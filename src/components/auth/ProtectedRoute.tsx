import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import type { AppRole } from '@/auth/access'

function LoadingPanel({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">{message}</div>
    </div>
  )
}

function AccessDenied({
  title,
  detail,
  onSignOut,
}: {
  title: string
  detail: string
  onSignOut: () => Promise<void>
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 text-zinc-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold">{title}</div>
            <div className="mt-1 text-xs text-zinc-500">{detail}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              void onSignOut()
            }}
            className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800"
          >
            切换账号
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ProtectedRoute({
  children,
  requireRole = 'member',
}: {
  children: ReactNode
  requireRole?: AppRole
}) {
  const auth = useAuth()
  const location = useLocation()

  if (!auth.initialized) {
    return <LoadingPanel message="正在校验登录状态..." />
  }

  if (!auth.authAvailable) {
    return <LoadingPanel message="当前环境未配置 Supabase 登录，无法访问受保护功能。" />
  }

  if (!auth.user) {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }

  if (!auth.isAuthorized) {
    return (
      <AccessDenied
        title="账号已登录，但未被授予访问权限"
        detail={`当前账号 ${auth.userEmail || '未知邮箱'} 不在授权名单内。请联系管理员授予权限后再登录。`}
        onSignOut={auth.signOut}
      />
    )
  }

  if (!auth.hasRole(requireRole)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 text-zinc-900">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">权限不足</div>
              <div className="mt-1 text-xs text-zinc-500">当前账号已登录，但没有访问该模块所需的管理员权限。</div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
