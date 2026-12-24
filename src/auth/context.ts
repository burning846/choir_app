import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { AppRole } from '@/auth/access'

export type UserPermission = {
  email: string
  role: AppRole
}

export type AuthContextValue = {
  refreshPermission: () => Promise<boolean>
  initialized: boolean
  authAvailable: boolean
  session: Session | null
  user: User | null
  permission: UserPermission | null
  userEmail: string
  isAuthorized: boolean
  isAdmin: boolean
  signInWithPassword: (email: string, password: string) => Promise<void>
  hasRecentLogin: () => Promise<boolean>
  updatePassword: (password: string) => Promise<void>
  signInWithMagicLink: (email: string, nextPath?: string) => Promise<void>
  signOut: () => Promise<void>
  hasRole: (role: AppRole) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)
