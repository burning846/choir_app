import { checkNewPassword } from '@/auth/breach'
import { authMessage, recentLogin } from '@/auth/password'
import { destination, destinationKey } from '@/auth/callback'
import { usePiecesStore } from '@/store/piecesStore'
import { useRecordingsStore } from '@/store/recordingsStore'
import type { Session, User } from '@supabase/supabase-js'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  hasRequiredRole,
  normalizeAppRole,
  normalizeEmail,
} from '@/auth/access'
import { AuthContext, type AuthContextValue, type UserPermission } from '@/auth/context'
import { getSupabaseClient } from '@/repositories/remote/client'
import { resolveRemoteConfig } from '@/repositories/remote/config'

type UserPermissionRow = {
  email: string
  role: string
}

function getAuthClient() {
  const config = resolveRemoteConfig(import.meta.env)
  if (!config) return null
  return getSupabaseClient(config)
}

async function loadPermission(user: User | null) {
  if (!user?.email) return null

  const supabase = getAuthClient()
  if (!supabase) return null

  const email = normalizeEmail(user.email)
  if (!email) return null

  const { data, error } = await supabase
    .from('user_permissions')
    .select('email, role')
    .eq('email', email)
    .maybeSingle<UserPermissionRow>()

  if (error) {
    throw new Error(error.message)
  }

  const role = normalizeAppRole(data?.role)
  if (!data || !role) return null

  return {
    email: normalizeEmail(data.email),
    role,
  } satisfies UserPermission
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = getAuthClient()
  const [initialized, setInitialized] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [permission, setPermission] = useState<UserPermission | null>(null)
  const requestRef = useRef(0)


  const identity = useRef('')
  const [failed, setFailed] = useState(false)
  const apply = useCallback(async (next: Session | null, initial: boolean) => {
    const ticket = ++requestRef.current
    const key = next ? next.user.id + ':' + next.user.email : ''
    const changed = key !== identity.current
    function clear() {
      usePiecesStore.getState().reset()
      useRecordingsStore.getState().reset()
      setPermission(null)
    }
    if (changed) {
      identity.current = key
      clear()
      setSession(null)
      setInitialized(false)
    }
    try {
      const role = await loadPermission(next?.user ?? null)
      if (ticket !== requestRef.current) return false
      if (!role) clear()
      setPermission(role)
      setSession(next)
      setFailed(false)
      setInitialized(true)
      return !!role
    } catch (error) {
      if (ticket !== requestRef.current) return false
      if (!initial && !changed) throw error
      setFailed(true)
      return false
    }
  }, [])
  const refreshPermission = useCallback(() => apply(session, false), [session, apply])

  useEffect(() => {
    if (!supabase) {
      setInitialized(true)
      return
    }

    // Supabase emits INITIAL_SESSION. Leave the auth lock before reading PostgREST.
    const invalidate = () => { requestRef.current++ }
    let timer: number | undefined
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, next) => {
      window.clearTimeout(timer)
      invalidate()
      timer = window.setTimeout(() => { void apply(next, true) }, 0)
    })
    return () => {
      window.clearTimeout(timer)
      invalidate()
      subscription.unsubscribe()
    }
  }, [supabase, apply])

  const hasRecentLogin = useCallback(async () => {
    if (!supabase || !session || !permission) return false
    const { data, error } = await supabase.auth.getClaims()
    return !error && data?.claims.sub === session.user.id && recentLogin(data.claims.amr)
  }, [supabase, session, permission])

  const value = useMemo<AuthContextValue>(
    () => ({
      refreshPermission,
      initialized,
      authAvailable: !!supabase,
      session,
      user: session?.user ?? null,
      permission,
      userEmail: normalizeEmail(session?.user?.email),
      isAuthorized: !!permission,
      isAdmin: permission?.role === 'admin',
      signInWithPassword: async (email, password) => {
        if (!supabase) throw new Error('当前环境未配置登录服务。')
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizeEmail(email),
          password,
        })
        if (error) throw new Error(authMessage(error, 'login'))
        localStorage.removeItem(destinationKey)
      },
      hasRecentLogin,
      updatePassword: async (password) => {
        if (!supabase || !session || !permission) throw new Error('请重新登录后再设置密码。')
        if (!await hasRecentLogin()) throw new Error('登录验证已过期，请刷新本页并重新验证。')
        await checkNewPassword(password, async prefix => {
          const { data, error } = await supabase.functions.invoke('password-range', {
            body: { prefix }, timeout: 15000,
          })
          if (error) throw error
          return data
        })
        const current = await supabase.auth.getSession()
        if (current.data.session?.user.id !== session.user.id) throw new Error('账号已切换，请重新登录。')
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw new Error(authMessage(error, 'update'))
      },
      signInWithMagicLink: async (email, nextPath = '/') => {
        if (!supabase) throw new Error('Supabase auth is not configured')

        const redirectUrl = new URL('/auth/callback', window.location.origin)

        const { error } = await supabase.auth.signInWithOtp({
          email: normalizeEmail(email),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: redirectUrl.toString(),
          },
        })

        if (error) {
          throw new Error(authMessage(error, 'link'))
        }
        localStorage.setItem(destinationKey, destination(nextPath))
      },
      signOut: async () => {
        if (!supabase) return
        const { error } = await supabase.auth.signOut()
        if (error) throw new Error(error.message)
      },
      hasRole: (role) => hasRequiredRole(permission?.role ?? null, role),
    }),
    [initialized, permission, session, supabase, refreshPermission, hasRecentLogin],
  )

  if (failed) return <div className="p-6 text-center">权限加载失败。
    <button onClick={() => window.location.reload()}>重新加载</button>
  </div>
  return <AuthContext.Provider value={value} key={session?.user.id}>{children}</AuthContext.Provider>
}
