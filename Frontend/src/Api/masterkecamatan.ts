import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterKecamatan = {
  idkecamatan: number
  idkabkota: number
  nmkecamatan: string
  alamat?: string | null
  telepon?: string | null
  status: string
  kdkecamatan?: string | null
  fax?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterKecamatanPaginatedResponse = {
  total: number
  items: MasterKecamatan[]
}

const BASE_URL = `${apiV1Url('masterkecamatan')}/`

export type MasterKecamatanDropdownParams = {
  page?: number
  limit?: number
  idkabkota?: number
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

export async function listMasterKecamatan(options?: { signal?: AbortSignal }): Promise<MasterKecamatan[]> {
  const response = await apiFetchJson<MaybeWrappedList<MasterKecamatan>>(BASE_URL, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterKecamatanDropdown(
  params?: MasterKecamatanDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterKecamatanPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.idkabkota === 'number' && Number.isFinite(params.idkabkota)) query.set('idkabkota', String(params.idkabkota))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<MasterKecamatanPaginatedResponse>(url, { signal: options?.signal })
}

export const masterKecamatanApi = {
  getById: (idkecamatan: number) =>
    apiFetchJson<MasterKecamatan>(joinUrl(BASE_URL, String(idkecamatan))),
  list: listMasterKecamatan,
  dropdown: listMasterKecamatanDropdown,
}
