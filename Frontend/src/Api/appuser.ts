import { apiFetchJson, handleUnauthorized, joinUrl } from './http'
import { apiV1Url, USE_COOKIE_SESSION } from './api'
import {
  buildAuthorizationHeaderValue,
  getStoredAuth,
  normalizeTokenType,
  TOKEN_STORAGE_KEY,
  TOKEN_TYPE_STORAGE_KEY,
  USER_STORAGE_KEY,
} from './auth'

export {
  USER_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  TOKEN_TYPE_STORAGE_KEY,
  getStoredAuth,
} from './auth'

export const APPUSER_API_BASE_URL = apiV1Url('appuser')

export type AppUserLoginRequest = {
  userid: string
  pwd: string
}

export type AppUserLoginResponse = {
  access_token: string
  token_type: string
  userid: string
  nama: string
}

export type AppUserMeResponse = {
  userid: string
  idupt?: number | null
  idkabkota?: number | null
  nmkabkota?: string | null
  kdtahap?: string | null
  idpeg?: number | null
  pegawai_nama?: string | null
  kdgroup?: string | null
  nik?: string | null
  nama?: string | null
  email?: string | null
  masaaktif?: string | null
  status?: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type AppUserRead = {
  userid: string
  idupt?: number | null
  nmkabkota?: string | null
  kdtahap?: string | null
  idpeg?: number | null
  pegawai_nama?: string | null
  kdgroup?: string | null
  nik?: string | null
  nama?: string | null
  email?: string | null
  masaaktif?: string | null
  status?: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type AppUserCreateRequest = {
  userid: string
  kdtahap: string
  kdgroup: string
  idupt?: number | null
  pwd?: string | null
  idpeg?: number | null
  nik?: string | null
  nama?: string | null
  email?: string | null
  masaaktif?: string | null
  status?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type AppUserUpdateRequest = {
  kdtahap?: string | null
  kdgroup?: string | null
  idupt?: number | null
  pwd?: string | null
  idpeg?: number | null
  nik?: string | null
  nama?: string | null
  email?: string | null
  masaaktif?: string | null
  status?: string | null
  updated_by?: string | null
}

const normalizeAppUserStatusValue = (value: unknown) => {
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (typeof value === 'number') return value === 1 ? '1' : '0'
  if (typeof value === 'string') return value.trim()
  return ''
}

export const isAppUserActive = (user: { status?: unknown; kdtahap?: unknown }) => {
  const status = normalizeAppUserStatusValue(user.status)
  if (status) return status === '1'
  const kdtahap = normalizeAppUserStatusValue(user.kdtahap)
  if (kdtahap) return kdtahap === '1'
  return true
}

const parseMasaAktifExpiry = (masaaktifRaw: unknown) => {
  const raw = typeof masaaktifRaw === 'string' ? masaaktifRaw.trim() : ''
  if (!raw) return null

  // Prefer date-only comparison to avoid timezone surprises (backend often uses UTC midnight).
  const datePrefix = raw.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePrefix)) {
    const parsed = new Date(`${datePrefix}T23:59:59.999`)
    return Number.isFinite(parsed.getTime()) ? parsed : null
  }

  const parsed = new Date(raw)
  return Number.isFinite(parsed.getTime()) ? parsed : null
}

export const isAppUserMasaAktifValid = (user: { masaaktif?: unknown }, now = new Date()) => {
  const expiry = parseMasaAktifExpiry(user.masaaktif)
  if (!expiry) return true
  return now.getTime() <= expiry.getTime()
}

export const getAppUserLoginBlockMessage = (
  user: { status?: unknown; kdtahap?: unknown; masaaktif?: unknown },
  now = new Date(),
) => {
  if (!isAppUserActive(user)) return 'user di non aktifkan silahkan hubungi admin pusat'
  if (!isAppUserMasaAktifValid(user, now)) return 'masa aktif user sudah berakhir'
  return null
}

const readErrorMessage = async (response: Response) => {
  const fallback = `Request gagal (HTTP ${response.status}).`
  try {
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const data = (await response.json()) as unknown
      if (
        typeof data === 'object' &&
        data !== null &&
        'message' in data &&
        typeof (data as { message: unknown }).message === 'string'
      ) {
        return (data as { message: string }).message
      }
      return fallback
    }

    const text = await response.text()
    return text.trim() ? text : fallback
  } catch {
    return fallback
  }
}

export const isAppUserLoggedIn = () => {
  if (typeof window === 'undefined') return false
  const userid = window.sessionStorage.getItem(USER_STORAGE_KEY)
  const token = window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  return Boolean(userid && token)
}

export const getStoredUserId = (): string | null => {
  if (typeof window === 'undefined') return null
  const userid = window.sessionStorage.getItem(USER_STORAGE_KEY)
  if (!userid) return null
  const trimmed = userid.trim()
  return trimmed ? trimmed : null
}

export const storeAuthFromLogin = (login: AppUserLoginResponse) => {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(USER_STORAGE_KEY, login.userid)
  window.sessionStorage.setItem(TOKEN_STORAGE_KEY, login.access_token)
  window.sessionStorage.setItem(TOKEN_TYPE_STORAGE_KEY, normalizeTokenType(login.token_type))
}

export const clearStoredAuth = () => {
  if (typeof window === 'undefined') return

  for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
    const key = window.localStorage.key(i)
    if (key && key.startsWith('masterwp:saved-nopols')) {
      window.localStorage.removeItem(key)
    }
  }

  window.sessionStorage.removeItem(USER_STORAGE_KEY)
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  window.sessionStorage.removeItem(TOKEN_TYPE_STORAGE_KEY)
}

export const appUserLogin = async (
  payload: AppUserLoginRequest,
  options?: { signal?: AbortSignal },
): Promise<AppUserLoginResponse> => {
  const timeoutSignal = AbortSignal.timeout(15_000)
  const response = await fetch(`${APPUSER_API_BASE_URL}/login`, {
    credentials: 'include',
    method: 'POST',
    headers: {
      ...(USE_COOKIE_SESSION ? { 'X-Session-Mode': 'cookie' } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: options?.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal,
  })

  if (!response.ok) {
    throw new Error(await readErrorMessage(response))
  }

  return (await response.json()) as AppUserLoginResponse
}

export const appUserMe = async (options: {
  token?: string
  tokenType?: string
  signal?: AbortSignal
}): Promise<AppUserMeResponse> => {
  const stored = options.token ? null : getStoredAuth()
  const token = options.token ?? stored?.token ?? ''
  const tokenType = options.tokenType ?? stored?.tokenType ?? undefined
  const authHeader = buildAuthorizationHeaderValue({ token, tokenType })
  if (!authHeader) throw new Error('Unauthorized: missing token')

  if (_meInFlight && _meInFlight.authHeader === authHeader) return await _meInFlight.promise

  const promise = (async () => {
    const init: RequestInit = {
      credentials: 'include',
      method: 'GET',
      headers: {
        Authorization: authHeader,
      },
    }

    // In React 18 StrictMode (dev), effects mount/unmount twice which can trigger
    // AbortController cleanup and produce noisy "Fetch failed loading" console messages.
    // We intentionally ignore abort signals in dev to avoid that noise.
    if (options.signal && !import.meta.env.DEV) init.signal = options.signal

    const response = await fetch(`${APPUSER_API_BASE_URL}/me`, init)

    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized()
      }
      if (import.meta.env.DEV) {
        console.warn('appUserMe failed', { status: response.status, hasAuthorization: Boolean(authHeader) })
      }
      throw new Error(await readErrorMessage(response))
    }

    return (await response.json()) as AppUserMeResponse
  })()

  _meInFlight = { authHeader, promise }
  try {
    return await promise
  } finally {
    if (_meInFlight?.authHeader === authHeader) _meInFlight = null
  }
}

let _meInFlight: { authHeader: string; promise: Promise<AppUserMeResponse> } | null = null

export const appUserLogout = async (options: {
  token: string
  tokenType?: string
  signal?: AbortSignal
}) => {
  const response = await fetch(`${APPUSER_API_BASE_URL}/logout`, {
    credentials: 'include',
    method: 'POST',
    headers: {
      Authorization: buildAuthorizationHeaderValue({ token: options.token, tokenType: options.tokenType }),
    },
    signal: options.signal,
  })

  if (!response.ok) {
    throw new Error(await readErrorMessage(response))
  }
}

type AppUserAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppUserAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const APPUSER_COLLECTION_URL = `${APPUSER_API_BASE_URL}/`

export type AppUserListParams = {
  search_key?: string | null
  search_value?: string | null
  is_match?: boolean | null
}

const buildQueryString = (params?: AppUserListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export const appUserApi = {
  list: async (
    auth: AppUserAuth,
    params?: AppUserListParams,
    options?: { signal?: AbortSignal },
  ): Promise<AppUserRead[]> =>
    await apiFetchJson<AppUserRead[]>(`${APPUSER_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
  getById: async (auth: AppUserAuth, userid: string): Promise<AppUserRead> =>
    await apiFetchJson<AppUserRead>(joinUrl(APPUSER_COLLECTION_URL, `${userid}`), {
      headers: withAuthHeaders(auth),
    }),
  create: async (auth: AppUserAuth, payload: AppUserCreateRequest): Promise<AppUserRead> =>
    await apiFetchJson<AppUserRead>(APPUSER_COLLECTION_URL, {
      method: 'POST',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  update: async (
    auth: AppUserAuth,
    userid: string,
    payload: AppUserUpdateRequest,
  ): Promise<AppUserRead> =>
    await apiFetchJson<AppUserRead>(joinUrl(APPUSER_COLLECTION_URL, `${userid}`), {
      method: 'PUT',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  remove: async (auth: AppUserAuth, userid: string): Promise<void> => {
    await apiFetchJson<void>(joinUrl(APPUSER_COLLECTION_URL, `${userid}`), {
      method: 'DELETE',
      headers: withAuthHeaders(auth),
    })
  },
}
