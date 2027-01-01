import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterKelurahan = {
  idkelurahan: number
  idkecamatan: number
  nmkelurahan: string
  alamat?: string | null
  telepon?: string | null
  status: string
  kdkelurahan?: string | null
  kodepos?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterKelurahanPaginatedResponse = {
  total: number
  items: MasterKelurahan[]
}

const BASE_URL = `${apiV1Url('masterkelurahan')}/`

export type MasterKelurahanDropdownParams = {
  page?: number
  limit?: number
  idkecamatan?: number
  search?: string
}

type MaybeWrappedList<T> = T[] | { data: T[] } | { results: T[] } | { items: T[] } | { value: T[] }

const unwrapList = <T,>(payload: MaybeWrappedList<T>): T[] => {
  if (Array.isArray(payload)) return payload
  if (typeof payload === 'object' && payload !== null && 'value' in payload && Array.isArray((payload as { value: T[] }).value)) {
    return (payload as { value: T[] }).value
  }
  if ('data' in payload && Array.isArray(payload.data)) return payload.data
  if ('results' in payload && Array.isArray(payload.results)) return payload.results
  if ('items' in payload && Array.isArray(payload.items)) return payload.items
  return []
}

export async function listMasterKelurahan(options?: { signal?: AbortSignal }): Promise<MasterKelurahan[]> {
  const response = await apiFetchJson<MaybeWrappedList<MasterKelurahan>>(BASE_URL, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterKelurahanDropdown(
  params?: MasterKelurahanDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterKelurahanPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.idkecamatan === 'number' && Number.isFinite(params.idkecamatan)) query.set('idkecamatan', String(params.idkecamatan))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<MasterKelurahanPaginatedResponse>(url, { signal: options?.signal })
}

export const masterKelurahanApi = {
  list: listMasterKelurahan,
  dropdown: listMasterKelurahanDropdown,
}
