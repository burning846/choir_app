export type AppRole = 'member' | 'admin'

const roleRank: Record<AppRole, number> = {
  member: 1,
  admin: 2,
}

export function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() || ''
}

export function normalizeAppRole(value?: string | null): AppRole | null {
  if (value === 'member' || value === 'admin') return value
  return null
}

export function hasRequiredRole(role: AppRole | null, requiredRole: AppRole) {
  if (!role) return false
  return roleRank[role] >= roleRank[requiredRole]
}
