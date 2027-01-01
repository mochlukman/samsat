import { unwrapListResponse } from './listResponse'
import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const MASTERPEGAWAI_API_BASE_URL = apiV1Url('masterpegawai')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const MASTERPEGAWAI_COLLECTION_URL = `${MASTERPEGAWAI_API_BASE_URL}/`

export type MasterPegawaiRead = {
  idpegawai: number
  idktp?: number | null
  nip?: string | null
  nik?: string | null
  nama?: string | null
  idupt?: number | null
  status?: string | null
  jabatan?: string | null
  pangkat?: string | null
  golongan?: string | null
  uid?: string | null
  telepon?: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type MasterPegawaiListParams = {
  page?: number
  limit?: number
  search?: string | null
  idupt?: number | string | null
  status?: string | number | null
  pegawai_status?: string | number | null
}

const buildQueryString = (params?: MasterPegawaiListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export type MasterPegawaiDropdownResponse = {
  total: number
  items: MasterPegawaiRead[]
}

export const masterPegawaiApi = {
  list: async (
    auth: AppAuth,
    params?: MasterPegawaiListParams,
    options?: { signal?: AbortSignal },
  ): Promise<MasterPegawaiRead[]> =>
    unwrapListResponse<MasterPegawaiRead>(await apiFetchJson<unknown>(`${MASTERPEGAWAI_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    })),
  dropdown: async (
    auth: AppAuth,
    params?: MasterPegawaiListParams,
    options?: { signal?: AbortSignal },
  ): Promise<MasterPegawaiRead[]> =>
    apiFetchJson<MasterPegawaiDropdownResponse>(`${MASTERPEGAWAI_API_BASE_URL}/dropdown${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }).then((response) => response.items ?? []),
  getById: async (
    auth: AppAuth,
    idpegawai: number | string,
    options?: { signal?: AbortSignal },
  ): Promise<MasterPegawaiRead> =>
    await apiFetchJson<MasterPegawaiRead>(joinUrl(MASTERPEGAWAI_COLLECTION_URL, `${idpegawai}`), {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
}

