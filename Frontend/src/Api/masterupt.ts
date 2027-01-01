import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const MASTERUPT_API_BASE_URL = apiV1Url('masterupt')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const MASTERUPT_COLLECTION_URL = `${MASTERUPT_API_BASE_URL}/`

export type MasterUptRead = {
  idupt: number
  idparent?: number | null
  kdupt?: string | null
  nmupt?: string | null
  kdlevel?: string | null
  upt_type?: string | null
  akroupt?: string | null
  alamat?: string | null
  telepon?: string | null
  idbank?: number | null
  idkabkota?: number | null
  kepala?: number | null
  koordinator?: number | null
  bendahara?: number | null
  norekb?: string | null
  status?: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type MasterUptCreate = {
  kdupt: string
  nmupt: string
  upt_type: string
  idparent?: number | null
  kdlevel?: string | null
  akroupt?: string | null
  alamat?: string | null
  telepon?: string | null
  idbank?: number | null
  idkabkota?: number | null
  kepala?: number | null
  koordinator?: number | null
  bendahara?: number | null
  norekb?: string | null
  status?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterUptUpdate = Partial<Omit<MasterUptCreate, 'created_by'>>

export type MasterUptListParams = {
  page?: number
  limit?: number
  search?: string | null
}

const buildQueryString = (params?: MasterUptListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export const masterUptApi = {
  create: (auth: AppAuth, payload: MasterUptCreate): Promise<MasterUptRead> =>
    apiFetchJson<MasterUptRead>(MASTERUPT_COLLECTION_URL, {
      method: 'POST', headers: withAuthHeaders(auth), body: JSON.stringify(payload),
    }),
  update: (auth: AppAuth, idupt: number | string, payload: MasterUptUpdate): Promise<MasterUptRead> =>
    apiFetchJson<MasterUptRead>(joinUrl(MASTERUPT_COLLECTION_URL, String(idupt)), {
      method: 'PUT', headers: withAuthHeaders(auth), body: JSON.stringify(payload),
    }),
  remove: (auth: AppAuth, idupt: number | string): Promise<{ message: string }> =>
    apiFetchJson<{ message: string }>(joinUrl(MASTERUPT_COLLECTION_URL, String(idupt)), {
      method: 'DELETE', headers: withAuthHeaders(auth),
    }),
  list: async (
    auth: AppAuth,
    params?: MasterUptListParams,
    options?: { signal?: AbortSignal },
  ): Promise<MasterUptRead[]> =>
    await apiFetchJson<MasterUptRead[]>(`${MASTERUPT_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
  getById: async (auth: AppAuth, idupt: number | string, options?: { signal?: AbortSignal }): Promise<MasterUptRead> =>
    await apiFetchJson<MasterUptRead>(joinUrl(MASTERUPT_COLLECTION_URL, `${idupt}`), {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
}

