export const USER_STORAGE_KEY = 'samsat-user'
export const TOKEN_STORAGE_KEY = 'samsat-access-token'
export const TOKEN_TYPE_STORAGE_KEY = 'samsat-token-type'

export type StoredAuth = { token: string; tokenType: string }

export const normalizeTokenType = (tokenType?: string | null) => {
  const trimmed = typeof tokenType === 'string' ? tokenType.trim() : ''
  if (!trimmed) return 'Bearer'
  const lower = trimmed.toLowerCase()
  if (lower === 'bearer') return 'Bearer'
  if (lower === 'token') return 'Token'
  if (lower === 'jwt') return 'JWT'
  return trimmed
}

export const getStoredAuth = (): StoredAuth | null => {
  if (typeof window === 'undefined') return null
  const token = window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  if (!token) return null
  const tokenType = normalizeTokenType(window.sessionStorage.getItem(TOKEN_TYPE_STORAGE_KEY))
  return { token, tokenType }
}

export const buildAuthorizationHeaderValue = (auth: {
  token: string
  tokenType?: string | null
}) => {
  const rawToken = typeof auth.token === 'string' ? auth.token.trim() : ''
  if (!rawToken) return ''

  // If token already contains a scheme (e.g. "Bearer xxx"), keep it and normalize known schemes.
  const match = rawToken.match(/^([A-Za-z]+)\s+(.+)$/)
  if (match) {
    const scheme = normalizeTokenType(match[1])
    return `${scheme} ${match[2].trim()}`
  }

  return `${normalizeTokenType(auth.tokenType)} ${rawToken}`
}
