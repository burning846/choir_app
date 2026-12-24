import type { ComponentType } from 'react'
import { NavLink } from 'react-router-dom'
import { KeyRound, Library, LogIn, LogOut, Mic, Music, Shield } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { cn } from '@/lib/utils'

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: ComponentType<{ className?: string }> }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'inline-flex items-center gap-1 rounded-md px-1.5 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm transition-colors',
          isActive ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
        )
      }
      end
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </NavLink>
  )
}

export default function TopNav() {
  const auth = useAuth()

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-2 px-3 py-1">
        <div className="flex items-center gap-2 text-zinc-900">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Music className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">合唱练习</div>
            <div className="text-[11px] text-zinc-500">MVP</div>
          </div>
        </div>

        <nav className="flex max-w-full flex-wrap items-center gap-1">
          {auth.isAuthorized ? (
            <>
              <NavItem to="/" label="曲目" icon={Library} />
              <NavItem to="/recordings" label="我的录音" icon={Mic} />
              {auth.isAdmin ? <NavItem to="/admin" label="管理员" icon={Shield} /> : null}
              <NavItem to="/password" label="密码" icon={KeyRound} />
              <button
                type="button"
                onClick={() => {
                  void auth.signOut()
                }}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-2 text-xs sm:px-3 sm:text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden max-w-44 truncate lg:block">{auth.userEmail}</span>
                <span>退出</span>
              </button>
            </>
          ) : (
            <NavItem to="/login" label="登录" icon={LogIn} />
          )}
        </nav>
      </div>
    </header>
  )
}
