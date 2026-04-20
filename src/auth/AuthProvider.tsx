import type { Session, User } from '@supabase/supabase-js'
import {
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

  useEffect(() => {
    if (!supabase) {
      setInitialized(true)
      return
    }

    let cancelled = false

    async function syncSession(nextSession: Session | null) {
      const nextRequest = requestRef.current + 1
      requestRef.current = nextRequest

      const nextPermission = await loadPermission(nextSession?.user ?? null)
      if (cancelled || requestRef.current !== nextRequest) return

      setSession(nextSession)
      setPermission(nextPermission)
      setInitialized(true)
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error
      return syncSession(data.session)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void syncSession(nextSession)
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [supabase])

  const value = useMemo<AuthContextValue>(
    () => ({
      initialized,
      authAvailable: !!supabase,
      session,
      user: session?.user ?? null,
      permission,
      userEmail: normalizeEmail(session?.user?.email),
      isAuthorized: !!permission,
      isAdmin: permission?.role === 'admin',
      signInWithMagicLink: async (email, nextPath = '/') => {
        if (!supabase) throw new Error('Supabase auth is not configured')

        const redirectUrl = new URL('/auth/callback', window.location.origin)
        if (nextPath && nextPath !== '/') {
          redirectUrl.searchParams.set('next', nextPath)
        }

        const { error } = await supabase.auth.signInWithOtp({
          email: normalizeEmail(email),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: redirectUrl.toString(),
          },
        })

        if (error) {
          throw new Error(error.message)
        }
      },
      signOut: async () => {
        if (!supabase) return
        const { error } = await supabase.auth.signOut()
        if (error) throw new Error(error.message)
      },
      hasRole: (role) => hasRequiredRole(permission?.role ?? null, role),
    }),
    [initialized, permission, session, supabase],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
