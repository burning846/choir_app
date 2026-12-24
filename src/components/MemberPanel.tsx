import { useState } from 'react'
import { normalizeEmail, type AppRole } from '@/auth/access'
import type { UserPermission } from '@/auth/context'
import { useAuth } from '@/auth/useAuth'
import { getSupabaseClient } from '@/repositories/remote/client'
import { resolveRemoteConfig } from '@/repositories/remote/config'

const labels = { admin: '管理员', member: '成员' }
const button = 'rounded-lg border px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50'

function client() {
  const config = resolveRemoteConfig(import.meta.env)
  if (!config) throw new Error()
  return getSupabaseClient(config)
}

export default function MemberPanel() {
  const { userEmail, isAdmin } = useAuth()
  const [rows, setRows] = useState<UserPermission[]>([])
  const [email, setEmail] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!isAdmin) return null

  async function refresh(success = '') {
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await client().from('user_permissions')
        .select('email, role').order('email').returns<UserPermission[]>()
      if (error || !data) throw new Error()
      setRows(data)
      setMessage(success)
    } catch {
      setRows([])
      setMessage(success + ' 无法加载成员，请刷新重试。')
    } finally {
      setBusy(false)
    }
  }

  async function change(address: string, previous: AppRole | null, next: AppRole | null) {
    const target = normalizeEmail(address)
    if (!target || target === normalizeEmail(userEmail)) return setMessage('不能更改自己的权限。')
    if (!previous && rows.some(row => row.email === target)) return setMessage('此邮箱已授权。')
    const action = next ? '设为' + labels[next] : '撤销访问权限'
    if (!window.confirm('确认将 ' + target + ' ' + action + '？')) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client().rpc('manage_permission', {
        target_email: target, expected_role: previous, new_role: next,
      })
      if (error) {
        if (error.message === 'permission_changed') return await refresh('权限已变化，请核对最新列表。')
        if (error.message === 'account_missing') return setMessage('请先在 Supabase Auth 中创建该账号。')
        if (error.code === '42501') return setMessage('没有操作权限，请重新登录。')
        throw error
      }
      if (!previous) setEmail('')
      await refresh(target + ' 的权限已更新。')
    } catch {
      setMessage('未能确认修改结果，请刷新并检查网络及数据库迁移。')
    } finally {
      setBusy(false)
    }
  }

  const visible = rows.filter(row => row.email.includes(normalizeEmail(query)))
  return (
    <details className="mb-6 rounded-2xl border bg-white p-4 text-zinc-900"
      onToggle={event => { if (event.currentTarget.open && !busy) void refresh() }}>
      <summary className="cursor-pointer text-sm font-semibold">成员与权限</summary>
      <p className="my-3 text-xs text-zinc-600">仅授权已有账号，不发送邀请。撤销权限会保留账号和录音。</p>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <form className="flex gap-2" onSubmit={event => {
          event.preventDefault()
          void change(email, null, 'member')
        }}>
          <input required type="email" aria-label="成员邮箱" placeholder="已有账号的邮箱"
            className="min-w-0 flex-1 rounded-lg border p-2 text-sm"
            value={email} onChange={event => setEmail(event.target.value)} />
          <button className="rounded-lg bg-zinc-900 px-3 text-sm text-white">添加成员</button>
        </form>
        <div className="flex gap-2">
          <input type="search" aria-label="搜索成员" placeholder="搜索邮箱"
            className="min-w-0 flex-1 rounded-lg border p-2 text-sm"
            value={query} onChange={event => setQuery(event.target.value)} />
          <button className={button} onClick={() => void refresh()}>刷新</button>
        </div>
        <p role="status" className="break-all text-sm">{busy ? '处理中…' : message}</p>
        <ul className="max-h-80 divide-y overflow-auto">
          {visible.map(({ email: address, role }) => {
            const next = role === 'admin' ? 'member' : 'admin'
            return <li key={address} className="flex flex-wrap items-center gap-2 py-3 text-sm">
              <span className="mr-auto break-all">{address} · {labels[role]}</span>
              {address === normalizeEmail(userEmail) ? '当前账号' : <>
                <button className={button} onClick={() => void change(address, role, next)}>设为{labels[next]}</button>
                <button className={button + ' text-red-700'} onClick={() => void change(address, role, null)}>撤销授权</button>
              </>}
            </li>
          })}
        </ul>
        {!busy && !visible.length && query && <p className="text-sm">未找到匹配成员</p>}
      </fieldset>
    </details>
  )
}
