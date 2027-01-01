import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterKabKota = {
  idkabkota: number
  idprovinsi: number
  nmkabkota: string
  akronim?: string | null
  ibukota?: string | null
  status: string
  bpkbid?: string | null
  kdkabkota?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterKabKotaCreateRequest = {
  idprovinsi: number
  nmkabkota: string
  akronim: string
  ibukota: string
  status: string
  bpkbid: string
  kdkabkota?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterKabKotaUpdateRequest = {
  idprovinsi?: number | null
  nmkabkota?: string | null
  akronim?: string | null
  ibukota?: string | null
  status?: string | null
  bpkbid?: string | null
  kdkabkota?: string | null
  updated_by?: string | null
}

export type MasterKabKotaPaginatedResponse = {
  total: number
  items: MasterKabKota[]
}

export type MasterKabKotaDropdownParams = {
  page?: number
  limit?: number
  search?: string
}

export type TransparansiDataPublikItem = {
  idkabkota: number
  nmkabkota: string
  objek_pajak: number
  persen: number
}

export type TransparansiDataPublikResponse = {
  total_kabkota: number
  total_objek_pajak: number
  items: TransparansiDataPublikItem[]
}

export type TransparansiDataPublikParams = {
  idprovinsi?: number
  status?: string
  top?: number
}

const BASE_URL = `${apiV1Url('masterkabkota')}/`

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

export async function listMasterKabKota(options?: { signal?: AbortSignal }): Promise<MasterKabKota[]> {
  const response = await apiFetchJson<MaybeWrappedList<MasterKabKota>>(BASE_URL, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterKabKotaDropdown(
  params?: MasterKabKotaDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterKabKotaPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<MasterKabKotaPaginatedResponse>(url, { signal: options?.signal })
}

export async function getMasterKabKotaById(idkabkota: number, options?: { signal?: AbortSignal }): Promise<MasterKabKota> {
  return await apiFetchJson<MasterKabKota>(joinUrl(BASE_URL, `${idkabkota}`), { signal: options?.signal })
}

export async function createMasterKabKota(
  payload: MasterKabKotaCreateRequest,
  options?: { signal?: AbortSignal },
): Promise<MasterKabKota> {
  return await apiFetchJson<MasterKabKota>(BASE_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })
}

export async function updateMasterKabKota(
  idkabkota: number,
  payload: MasterKabKotaUpdateRequest,
  options?: { signal?: AbortSignal },
): Promise<MasterKabKota> {
  return await apiFetchJson<MasterKabKota>(joinUrl(BASE_URL, `${idkabkota}`), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })
}

export async function deleteMasterKabKota(idkabkota: number, options?: { signal?: AbortSignal }): Promise<{ message: string }> {
  return await apiFetchJson<{ message: string }>(joinUrl(BASE_URL, `${idkabkota}`), {
    method: 'DELETE',
    signal: options?.signal,
  })
}

export async function getTransparansiDataPublik(
  params?: TransparansiDataPublikParams,
  options?: { signal?: AbortSignal },
): Promise<TransparansiDataPublikResponse> {
  const query = new URLSearchParams()

  if (typeof params?.idprovinsi === 'number' && Number.isFinite(params.idprovinsi)) query.set('idprovinsi', String(params.idprovinsi))
  if (typeof params?.status === 'string' && params.status.trim() !== '') query.set('status', params.status.trim())
  if (typeof params?.top === 'number' && Number.isFinite(params.top)) query.set('top', String(params.top))

  const url = joinUrl(BASE_URL, `transparansi${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<TransparansiDataPublikResponse>(url, { signal: options?.signal })
}

export const masterKabKotaApi = {
  list: listMasterKabKota,
  dropdown: listMasterKabKotaDropdown,
  getById: getMasterKabKotaById,
  create: createMasterKabKota,
  update: updateMasterKabKota,
  remove: deleteMasterKabKota,
  transparansi: getTransparansiDataPublik,
}
