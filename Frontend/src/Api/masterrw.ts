import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterRw = {
  idrw: number
  idkelurahan: number
  alamat: string
  status: string
  kdrw?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterRwPaginatedResponse = {
  total: number
  items: MasterRw[]
}

const BASE_URL = `${apiV1Url('masterrw')}/`

export type MasterRwDropdownParams = {
  page?: number
  limit?: number
  idkelurahan?: number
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

export async function listMasterRw(options?: { signal?: AbortSignal }): Promise<MasterRw[]> {
  const response = await apiFetchJson<MaybeWrappedList<MasterRw>>(BASE_URL, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterRwDropdown(
  params?: MasterRwDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterRwPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.idkelurahan === 'number' && Number.isFinite(params.idkelurahan)) query.set('idkelurahan', String(params.idkelurahan))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  const response = await apiFetchJson<unknown>(url, { signal: options?.signal })
  const payload = typeof response === 'object' && response !== null && 'data' in response ? (response as { data: unknown }).data : response
  const items = unwrapList(payload as MaybeWrappedList<MasterRw>)
  const totalRaw =
    typeof response === 'object' && response !== null
      ? ((response as Record<string, unknown>).total ?? (response as Record<string, unknown>).count ?? (response as Record<string, unknown>).Total)
      : null
  const total =
    typeof totalRaw === 'number'
      ? totalRaw
      : typeof totalRaw === 'string' && totalRaw.trim()
        ? Number(totalRaw)
        : items.length
  return { total: Number.isFinite(total) ? total : items.length, items }
}

export async function getMasterRwById(idrw: number, options?: { signal?: AbortSignal }): Promise<MasterRw> {
  const response = await apiFetchJson<MasterRw>(joinUrl(BASE_URL, `${idrw}`), { signal: options?.signal })
  return response
}

export const masterRwApi = {
  list: listMasterRw,
  dropdown: listMasterRwDropdown,
  getById: getMasterRwById,
}
