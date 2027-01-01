import { apiFetchJson, joinUrl } from './http'
import type { ApiError } from './http'
import type { AppRoleRead } from './approle'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const APPOTOR_API_BASE_URL = apiV1Url('appotor')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const APPOTOR_COLLECTION_URL = `${APPOTOR_API_BASE_URL}/`
const APPOTOR_BY_KDGROUP_URL = joinUrl(APPOTOR_COLLECTION_URL, 'by-kdgroup/')

export type AppOtorListParams = {
  search_key?: string | null
  search_value?: string | null
  is_match?: boolean | null
}

const buildQueryString = (params?: AppOtorListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export type AppOtorRead = {
  kdgroup?: string | null
  roleid?: string | null
  ket?: string | null
  role?: AppRoleRead | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type AppOtorCreateRequest = {
  kdgroup: string
  roleid: string
  ket?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export const appOtorApi = {
  list: async (
    auth: AppAuth,
    params?: AppOtorListParams,
    options?: { signal?: AbortSignal },
  ): Promise<AppOtorRead[]> =>
    await apiFetchJson<AppOtorRead[]>(`${APPOTOR_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
  bulkByKdgroup: async (auth: AppAuth, kdgroup: string): Promise<AppOtorRead[]> =>
    await apiFetchJson<AppOtorRead[]>(
      joinUrl(APPOTOR_BY_KDGROUP_URL, encodeURIComponent(kdgroup)),
      {
        headers: withAuthHeaders(auth),
      },
    ),
  create: async (auth: AppAuth, payload: AppOtorCreateRequest): Promise<AppOtorRead> =>
    await apiFetchJson<AppOtorRead>(APPOTOR_COLLECTION_URL, {
      method: 'POST',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  remove: async (
    auth: AppAuth,
    identifier:
      | string
      | number
      | { kdgroup: string; roleid: string },
  ): Promise<void> => {
    if (typeof identifier === 'string' || typeof identifier === 'number') {
      await apiFetchJson<void>(joinUrl(APPOTOR_COLLECTION_URL, `${identifier}`), {
        method: 'DELETE',
        headers: withAuthHeaders(auth),
      })
      return
    }

    const tryDelete = async (url: string) => {
      await apiFetchJson<void>(url, {
        method: 'DELETE',
        headers: withAuthHeaders(auth),
      })
    }

    const queryUrl = new URL(APPOTOR_COLLECTION_URL)
    queryUrl.searchParams.set('kdgroup', identifier.kdgroup)
    queryUrl.searchParams.set('roleid', identifier.roleid)

    try {
      await tryDelete(queryUrl.toString())
      return
    } catch (e) {
      const status = (e as ApiError | null)?.status
      if (status !== 404 && status !== 405) throw e
    }

    const pathUrl = joinUrl(
      APPOTOR_COLLECTION_URL,
      `${encodeURIComponent(identifier.kdgroup)}/${encodeURIComponent(identifier.roleid)}`,
    )
    await tryDelete(pathUrl)
  },
}
