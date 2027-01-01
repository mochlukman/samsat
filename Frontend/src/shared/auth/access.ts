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

export const isPoliceRole = (value: unknown) => {
  const code = normalizeGroupCode(value)
  return code === 'POLISI' || code === 'ADMINPOL'
}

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

export const isAppUserSuperadmin = (kdgroup: unknown) => normalizeGroupCode(kdgroup) === 'ADMINISTRATOR'

export const isAdminGroup: (kdgroup: unknown, nmgroup?: unknown) => boolean = (kdgroup) => {
  const code = normalizeGroupCode(kdgroup)
  const ADMIN_CODES = new Set(['ADM', 'ADMIN', 'ADMINISTRATOR', 'SUPERADMIN', 'ROOT'])
  return ADMIN_CODES.has(code)
}

export const getStoredAccess = (): StoredAccess | null => {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(ACCESS_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredAccess
  } catch {
    return null
  }
}

export const storeAccess = (value: StoredAccess) => {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(value))
}

export const clearStoredAccess = () => {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(ACCESS_STORAGE_KEY)
}

export const hasPenetapanGrant = () => {
  const access = getStoredAccess()
  return isAppUserSuperadmin(access?.kdgroup) || Boolean(access?.allowedRoleIds?.includes('04.02.'))
}

export const canExportSkpExcel = (report: string, period: string) =>
  isAppUserSuperadmin(getStoredAccess()?.kdgroup) && report === 'pembayaran' && period === 'bulanan'
