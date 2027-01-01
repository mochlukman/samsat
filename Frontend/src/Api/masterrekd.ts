import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const MASTERREKD_API_BASE_URL = apiV1Url('masterrekd')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const MASTERREKD_COLLECTION_URL = `${MASTERREKD_API_BASE_URL}/`

export type MasterRekdRead = {
  idrekd: number
  kdrek: string
  idparent: number | null
  mtglevel: string | null
  nmrek: string
  kdjnspjk: string | null
  rek_type: string | null
  status: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export const masterRekdApi = {
  /**
   * Mengambil semua data masterrekd tanpa parameter/query string
   */
  list: async (
    auth: AppAuth,
    options?: { signal?: AbortSignal },
  ): Promise<MasterRekdRead[]> =>
    await apiFetchJson<MasterRekdRead[]>(MASTERREKD_COLLECTION_URL, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),

  /**
   * Mengambil detail berdasarkan ID
   */
  getById: async (
    auth: AppAuth, 
    idrekd: number | string, 
    options?: { signal?: AbortSignal }
  ): Promise<MasterRekdRead> =>
    await apiFetchJson<MasterRekdRead>(joinUrl(MASTERREKD_COLLECTION_URL, `${idrekd}`), {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
}