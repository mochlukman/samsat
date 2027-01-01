import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const APPROLE_API_BASE_URL = apiV1Url('approle')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const APPROLE_COLLECTION_URL = `${APPROLE_API_BASE_URL}/`

const safeDecodeURIComponent = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const encodePathSegment = (value: string) => {
  // We intentionally double-encode roleId so the final URL contains "%252E" for a trailing dot,
  // matching the behavior seen in Swagger UI and avoiding IIS/Windows trailing-dot path issues.
  //
  // Examples:
  // - "00." -> inner "00%2E" -> outer "00%252E"
  // - "00%252E" -> decode twice -> "00." -> outer "00%252E"
  const decoded = safeDecodeURIComponent(safeDecodeURIComponent(value))
  const inner = encodeURIComponent(decoded).replace(/\./g, '%2E')
  return encodeURIComponent(inner)
}

const buildAppRoleItemUrl = (roleId: string) => joinUrl(APPROLE_API_BASE_URL, encodePathSegment(roleId))

export type AppRoleListParams = {
  search_key?: string | null
  search_value?: string | null
  is_match?: boolean | null
}

const buildQueryString = (params?: AppRoleListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export type AppRoleRead = {
  roleid?: string | null
  idapp?: number | null
  role?: string | null
  role_type?: string | null
  menuid?: string | null
  parentid?: string | null
  bantuan?: string | null
  link?: string | null
  icon?: string | null
  kdlevel?: number | null
  is_show?: number | boolean | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type AppRoleCreateRequest = {
  roleid: string
  idapp?: number | null
  role: string
  role_type?: string | null
  menuid?: string | null
  parentid?: string | null
  bantuan?: string | null
  link?: string | null
  icon?: string | null
  kdlevel?: number | null
  is_show?: number | boolean | null
  created_by?: string | null
  updated_by?: string | null
}

export type AppRoleUpdateRequest = {
  idapp?: number | null
  role?: string | null
  role_type?: string | null
  menuid?: string | null
  parentid?: string | null
  bantuan?: string | null
  link?: string | null
  icon?: string | null
  kdlevel?: number | null
  is_show?: number | boolean | null
  updated_by?: string | null
}

export const appRoleApi = {
  list: async (
    auth: AppAuth,
    params?: AppRoleListParams,
    options?: { signal?: AbortSignal },
  ): Promise<AppRoleRead[]> =>
    await apiFetchJson<AppRoleRead[]>(`${APPROLE_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
  getById: async (auth: AppAuth, roleId: string): Promise<AppRoleRead> =>
    await apiFetchJson<AppRoleRead>(buildAppRoleItemUrl(roleId), {
      headers: withAuthHeaders(auth),
    }),
  create: async (auth: AppAuth, payload: AppRoleCreateRequest): Promise<AppRoleRead> =>
    await apiFetchJson<AppRoleRead>(APPROLE_COLLECTION_URL, {
      method: 'POST',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  update: async (
    auth: AppAuth,
    roleId: string,
    payload: AppRoleUpdateRequest,
  ): Promise<AppRoleRead> =>
    await apiFetchJson<AppRoleRead>(buildAppRoleItemUrl(roleId), {
      method: 'PUT',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  remove: async (auth: AppAuth, roleId: string): Promise<void> => {
    await apiFetchJson<void>(buildAppRoleItemUrl(roleId), {
      method: 'DELETE',
      headers: withAuthHeaders(auth),
    })
  },
}
