import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const MASTERBENDAHARA_API_BASE_URL = apiV1Url('masterbendahara')

type AppAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const MASTERBENDAHARA_COLLECTION_URL = `${MASTERBENDAHARA_API_BASE_URL}/`

type MaybeWrappedList<T> = T[] | { data: T[] } | { results: T[] } | { items: T[] } | { value: T[] }

const unwrapList = <T,>(payload: MaybeWrappedList<T>): T[] => {
  if (Array.isArray(payload)) return payload
  if (typeof payload === 'object' && payload !== null && 'value' in payload && Array.isArray((payload as { value: T[] }).value)) {
    return (payload as { value: T[] }).value
  }
  if (typeof payload === 'object' && payload !== null && 'data' in payload && Array.isArray((payload as { data: T[] }).data)) {
    return (payload as { data: T[] }).data
  }
  if (typeof payload === 'object' && payload !== null && 'results' in payload && Array.isArray((payload as { results: T[] }).results)) {
    return (payload as { results: T[] }).results
  }
  if (typeof payload === 'object' && payload !== null && 'items' in payload && Array.isArray((payload as { items: T[] }).items)) {
    return (payload as { items: T[] }).items
  }
  return []
}

export type MasterBendaharaRead = {
  idbend: number
  idpegawai?: number | null
  idbank?: number | null
  norek?: string | null
  namarek?: string | null
  jnsbend?: string | null
  status?: string | number | null
  jabatan?: string | null
  pangkat?: string | null
  uid?: string | null
  koordinator?: number | null
  idrekening?: number | null
  telepon?: string | null
  ket?: string | null
  created_at?: string | null
  created_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
  [key: string]: unknown
}

export type MasterBendaharaListParams = {
  own_only?: boolean
  page?: number
  limit?: number
  search?: string | null
  jnsbend?: string | null
  status?: string | number | null
  idpegawai?: number | null
}

export type MasterBendaharaByIduptParams = {
  idupt: number | string
  status?: string | number | null
  pegawai_status?: string | number | null
}

const buildQueryString = (params?: MasterBendaharaListParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export type MasterBendaharaCreateRequest = {
  norek: string
  namarek: string
  jnsbend: string
  status: string | number
  idpegawai?: number | null
  idbank?: number | null
  jabatan?: string | null
  pangkat?: string | null
  uid?: string | null
  koordinator?: number | null
  idrekening?: number | null
  telepon?: string | null
  ket?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterBendaharaUpdateRequest = Partial<Omit<MasterBendaharaCreateRequest, 'created_by'>> & {
  updated_by?: string | null
}

export type BendaharaEmployee = {
  idpegawai: number
  idupt: number
  nama: string
  nip: string
  status: string
}

export const masterBendaharaApi = {
  employeeLookup: (auth: AppAuth, signal?: AbortSignal) =>
    apiFetchJson<{ can_edit: boolean; employees: BendaharaEmployee[] }>(
      joinUrl(MASTERBENDAHARA_COLLECTION_URL, 'employee-lookup'),
      { headers: withAuthHeaders(auth), signal },
    ),


  list: async (
    auth: AppAuth,
    params?: MasterBendaharaListParams,
    options?: { signal?: AbortSignal },
  ): Promise<MasterBendaharaRead[]> => {
    const response = await apiFetchJson<unknown>(`${MASTERBENDAHARA_COLLECTION_URL}${buildQueryString(params)}`, {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    })

    const payload =
      typeof response === 'object' && response !== null && 'data' in response
        ? (response as { data: unknown }).data
        : response

    return unwrapList(payload as MaybeWrappedList<MasterBendaharaRead>)
  },

  getById: async (
    auth: AppAuth,
    idbend: number | string,
    options?: { signal?: AbortSignal },
  ): Promise<MasterBendaharaRead> => {
    const response = await apiFetchJson<unknown>(joinUrl(MASTERBENDAHARA_COLLECTION_URL, `${idbend}`), {
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    })

    const payload =
      typeof response === 'object' && response !== null && 'data' in response
        ? (response as { data: unknown }).data
        : response

    return payload as MasterBendaharaRead
  },

  listByIdupt: async (
    auth: AppAuth,
    params: MasterBendaharaByIduptParams,
    options?: { signal?: AbortSignal },
  ): Promise<MasterBendaharaRead[]> => {
    const response = await apiFetchJson<unknown>(
      `${joinUrl(MASTERBENDAHARA_COLLECTION_URL, 'by-idupt')}?${buildQueryString(params).replace(/^\?/, '')}`,
      {
        headers: withAuthHeaders(auth),
        signal: options?.signal,
      },
    )

    const payload =
      typeof response === 'object' && response !== null && 'data' in response
        ? (response as { data: unknown }).data
        : response

    return unwrapList(payload as MaybeWrappedList<MasterBendaharaRead>)
  },

  create: async (
    auth: AppAuth,
    payload: MasterBendaharaCreateRequest,
    options?: { signal?: AbortSignal },
  ): Promise<MasterBendaharaRead> =>
    await apiFetchJson<MasterBendaharaRead>(MASTERBENDAHARA_COLLECTION_URL, {
      method: 'POST',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  update: async (
    auth: AppAuth,
    idbend: number | string,
    payload: MasterBendaharaUpdateRequest,
    options?: { signal?: AbortSignal },
  ): Promise<MasterBendaharaRead> =>
    await apiFetchJson<MasterBendaharaRead>(joinUrl(MASTERBENDAHARA_COLLECTION_URL, `${idbend}`), {
      method: 'PUT',
      headers: withAuthHeaders(auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  remove: async (auth: AppAuth, idbend: number | string, options?: { signal?: AbortSignal }): Promise<void> =>
    await apiFetchJson<void>(joinUrl(MASTERBENDAHARA_COLLECTION_URL, `${idbend}`), {
      method: 'DELETE',
      headers: withAuthHeaders(auth),
      signal: options?.signal,
    }),
}
