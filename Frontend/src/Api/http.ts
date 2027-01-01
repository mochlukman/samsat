import {
  buildAuthorizationHeaderValue,
  getStoredAuth,
  TOKEN_STORAGE_KEY,
  TOKEN_TYPE_STORAGE_KEY,
  USER_STORAGE_KEY,
} from './auth'
import { clearStoredAccess } from '../shared/auth/access'

export type ApiErrorBody = {
  message?: string
  detail?: string
  errors?: unknown
}

export type ApiError = Error & {
  status?: number
  body?: unknown
}

let unauthorizedHandled = false

export const handleUnauthorized = () => {
  if (typeof window === 'undefined' || unauthorizedHandled) return
  unauthorizedHandled = true

  window.sessionStorage.removeItem(USER_STORAGE_KEY)
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  window.sessionStorage.removeItem(TOKEN_TYPE_STORAGE_KEY)
  clearStoredAccess()
  window.sessionStorage.setItem('samsat-session-expired', '1')

  if (!window.location.pathname.startsWith('/login')) {
    window.location.replace('/login')
  }
}

const buildError = async (response: Response): Promise<ApiError> => {
  let body: unknown = undefined
  try {
    body = (await response.json()) as unknown
  } catch {
    body = await response.text().catch(() => undefined)
  }

  if (response.status === 401) {
    handleUnauthorized()
  }

  const message =
    typeof body === 'object' && body !== null
      ? typeof (body as ApiErrorBody).message === 'string' && (body as ApiErrorBody).message!.trim()
        ? (body as ApiErrorBody).message!.trim()
        : typeof (body as ApiErrorBody).detail === 'string' && (body as ApiErrorBody).detail!.trim()
          ? (body as ApiErrorBody).detail!.trim()
          : `Request failed (${response.status})`
      : `Request failed (${response.status})`

  const error = new Error(message) as ApiError
  error.status = response.status
  error.body = body
  return error
}

export const apiFetchJson = async <T>(
  url: string,
  options?: RequestInit,
): Promise<T> => {
  const headers = new Headers(options?.headers ?? undefined)

  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const isFormDataBody = typeof FormData !== 'undefined' && options?.body instanceof FormData
  if (options?.body && !isFormDataBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const auth = getStoredAuth()
  if (auth && !headers.has('Authorization')) {
    headers.set('Authorization', buildAuthorizationHeaderValue(auth))
  }

  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  })

  if (!response.ok) {
    throw await buildError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const joinUrl = (base: string, path: string) => {
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path
  return `${normalizedBase}${normalizedPath}`
}
