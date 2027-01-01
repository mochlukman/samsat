import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const APPGROUPUSER_API_BASE_URL =
  apiV1Url('appgroupuser')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

// Permission check functions
export const canInsert = (g?: AppGroupUserRead | null) =>
  g?.stinsert === "Y" || g?.tambah === true || g?.tambah === 1;

export const canUpdate = (g?: AppGroupUserRead | null) =>
  g?.stupdate === "Y" || g?.edit === true || g?.edit === 1;

export const canView = (g?: AppGroupUserRead | null) =>
  g?.stview === "Y" || g?.lihat === true || g?.lihat === 1;

export const canDelete = (g?: AppGroupUserRead | null) =>
  g?.stdelete === "Y" || g?.hapus === true || g?.hapus === 1;


const APPGROUPUSER_COLLECTION_URL = `${APPGROUPUSER_API_BASE_URL}/`

export type AppGroupUserListParams = {
  search_key?: string | null
  search_value?: string | null
  is_match?: boolean | null
}

const buildQueryString = (params?: AppGroupUserListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export type AppGroupUserRead = {
  idgroup?: number | null
  kdgroup?: string | null
  nmgroup?: string | null
  // Backend field name
  ket?: string | null
  // Legacy/alternate field name (keep for compatibility)
  keterangan?: string | null

  // Backend field names: 'Y' / 'N'
  stinsert?: string | null
  stupdate?: string | null
  stdelete?: string | null
  stview?: string | null
  // Legacy/alternate field names (keep for compatibility)
  tambah?: boolean | number | string | null
  edit?: boolean | number | string | null
  hapus?: boolean | number | string | null
  lihat?: boolean | number | string | null

  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type AppGroupUserCreateRequest = {
  kdgroup: string
  nmgroup: string
  // Backend field name
  ket?: string | null
  stinsert?: string | null
  stupdate?: string | null
  stdelete?: string | null
  stview?: string | null
  // Legacy/alternate field name (keep for compatibility)
  keterangan?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type AppGroupUserUpdateRequest = {
  nmgroup?: string | null
  // Backend field name
  ket?: string | null
  stinsert?: string | null
  stupdate?: string | null
  stdelete?: string | null
  stview?: string | null
  // Legacy/alternate field name (keep for compatibility)
  keterangan?: string | null
  updated_by?: string | null
}

export const appGroupUserApi = {
  list: async (
    auth: AppAuth,
    params?: AppGroupUserListParams,
    options?: { signal?: AbortSignal },
  ): Promise<AppGroupUserRead[]> =>
    await apiFetchJson<AppGroupUserRead[]>(`${APPGROUPUSER_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
  getById: async (auth: AppAuth, groupId: string): Promise<AppGroupUserRead> =>
    await apiFetchJson<AppGroupUserRead>(
      joinUrl(APPGROUPUSER_COLLECTION_URL, `${groupId}`),
      { headers: withAuthHeaders(auth) },
    ),
  create: async (
    auth: AppAuth,
    payload: AppGroupUserCreateRequest,
  ): Promise<AppGroupUserRead> =>
    await apiFetchJson<AppGroupUserRead>(APPGROUPUSER_COLLECTION_URL, {
      method: 'POST',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
    }),
  update: async (
    auth: AppAuth,
    groupId: string,
    payload: AppGroupUserUpdateRequest,
  ): Promise<AppGroupUserRead> =>
    await apiFetchJson<AppGroupUserRead>(
      joinUrl(APPGROUPUSER_COLLECTION_URL, `${groupId}`),
      {
        method: 'PUT',
        headers: withAuthHeaders(auth),
        body: JSON.stringify(payload),
      },
    ),
  remove: async (auth: AppAuth, groupId: string): Promise<void> => {
    await apiFetchJson<void>(joinUrl(APPGROUPUSER_COLLECTION_URL, `${groupId}`), {
      method: 'DELETE',
      headers: withAuthHeaders(auth),
    })
  },
}
