export const ACCESS_STORAGE_KEY = 'samsat-access'

export type StoredAccess = {
  kdgroup?: string | null
  isAdmin?: boolean
  allowedRoleIds?: string[]
  allowedPaths?: string[]
  fetchedAt?: string
}

export const normalizeGroupCode = (value: unknown) =>
  typeof value === 'string' ? value.trim().toUpperCase() : ''

export const normalizeMenuPath = (value: unknown) => {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''

  let path = trimmed
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      path = new URL(trimmed).pathname
    }
  } catch {
    // ignore invalid URL, fallback to raw string
  }

  if (!path.startsWith('/')) path = `/${path}`
  return path.length > 1 ? path.replace(/\/$/, '') : path
}

export const isAdminGroup = (kdgroup: unknown, nmgroup?: unknown) => {
  const code = normalizeGroupCode(kdgroup)
  const name = typeof nmgroup === 'string' ? nmgroup.trim().toLowerCase() : ''

  if (!code && !name) return false

  const ADMIN_CODES = new Set(['ADM', 'ADMIN', 'ADMINISTRATOR', 'SUPERADMIN', 'ROOT'])
  if (ADMIN_CODES.has(code)) return true

  const normalizedName = name.replace(/\s+/g, ' ').trim()
  if (normalizedName === 'admin' || normalizedName === 'administrator' || normalizedName === 'super admin') return true

  return false
}

export const getStoredAccess = (): StoredAccess | null => {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(ACCESS_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredAccess
  } catch {
    return null
  }
}

export const storeAccess = (value: StoredAccess) => {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(value))
}

export const clearStoredAccess = () => {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(ACCESS_STORAGE_KEY)
}
