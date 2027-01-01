import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterKtp = {
  idktp: number
  nik: string
  nama: string
  nohp?: string | null
  alamat?: string | null
  idkabkokta: number
  idkecamatan: number
  idkelurahan: number
  agama?: number | null
  tgldaftar?: string | null
  idprovinsi?: number | null
  idrw?: number | null
  idrt?: number | null
  kdrt?: string | null
  nikah?: number | null
  tempatlahir?: string | null
  tgllahir?: string | null
  tglregistrasi?: string | null
  nokk?: string | null
  nobpjs?: string | null
  goldarah?: string | null
  email?: string | null
  pendidikan?: string | null
  jeniskelamin?: string | null
  dusun?: string | null
  pekerjaan?: string | null
  namaayah?: string | null
  namaibu?: string | null
  negara?: string | null
  statwn?: string | null
  statint?: string | null
  tglint?: string | null
  ket?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterKtpDropdownItem = Pick<MasterKtp, 'idktp' | 'nik' | 'nama'>

export type MasterKtpPaginatedResponse = {
  total: number
  items: MasterKtpDropdownItem[]
}

const BASE_URL = `${apiV1Url('masterktp')}/`

export type MasterKtpCreateRequest = {
  nik: string
  nama: string
  nohp: string
  alamat: string
  idkabkokta: number
  idkecamatan: number
  idkelurahan: number
  agama?: number | null
  tgldaftar?: string | null
  idprovinsi?: number | null
  idrw?: number | null
  idrt?: number | null
  kdrt?: string | null
  nikah?: number | null
  tempatlahir?: string | null
  tgllahir?: string | null
  tglregistrasi?: string | null
  nokk?: string | null
  nobpjs?: string | null
  goldarah?: string | null
  email?: string | null
  pendidikan?: string | null
  jeniskelamin?: string | null
  dusun?: string | null
  pekerjaan?: string | null
  namaayah?: string | null
  namaibu?: string | null
  negara?: string | null
  statwn?: string | null
  statint?: string | null
  tglint?: string | null
  ket?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterKtpListParams = {
  page?: number
  limit?: number
  search?: string
}

export type MasterKtpDropdownParams = {
  page?: number
  limit?: number
  search?: string
}

type MaybeWrappedList<T> = T[] | { data: T[] } | { results: T[] } | { items: T[] } | { value: T[] }
type MaybeWrappedItem<T> = T | { data: T } | { result: T }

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

const unwrapItem = <T,>(payload: MaybeWrappedItem<T>): T => {
  if (typeof payload === 'object' && payload !== null) {
    if ('data' in payload) return (payload as { data: T }).data
    if ('result' in payload) return (payload as { result: T }).result
  }
  return payload as T
}

export async function listMasterKtp(params?: MasterKtpListParams, options?: { signal?: AbortSignal }): Promise<MasterKtp[]> {
  const query = new URLSearchParams()
  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())
  const url = `${BASE_URL}${query.size ? `?${query.toString()}` : ''}`
  const response = await apiFetchJson<MaybeWrappedList<MasterKtp>>(url, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterKtpDropdown(
  params?: MasterKtpDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterKtpPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<MasterKtpPaginatedResponse>(url, { signal: options?.signal })
}

export async function getMasterKtpById(idktp: number, options?: { signal?: AbortSignal }): Promise<MasterKtp> {
  const response = await apiFetchJson<MaybeWrappedItem<MasterKtp>>(joinUrl(BASE_URL, `${idktp}`), { signal: options?.signal })
  return unwrapItem(response)
}

export async function createMasterKtp(
  payload: MasterKtpCreateRequest,
  options?: { signal?: AbortSignal },
): Promise<MasterKtp> {
  const response = await apiFetchJson<MaybeWrappedItem<MasterKtp>>(BASE_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })
  return unwrapItem(response)
}

export const masterKtpApi = {
  list: listMasterKtp,
  dropdown: listMasterKtpDropdown,
  getById: getMasterKtpById,
  create: createMasterKtp,
}
