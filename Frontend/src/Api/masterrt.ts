import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type MasterRt = {
  idrt: number
  idrw: number
  status: string
  kdrt?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type MasterRtPaginatedResponse = {
  total: number
  items: MasterRt[]
}

const BASE_URL = `${apiV1Url('masterrt')}/`

export type MasterRtDropdownParams = {
  page?: number
  limit?: number
  idrw?: number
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

export async function listMasterRt(
  params?: { page?: number; limit?: number; idrw?: number },
  options?: { signal?: AbortSignal },
): Promise<MasterRt[]> {
  const query = new URLSearchParams()
  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.idrw === 'number' && Number.isFinite(params.idrw)) query.set('idrw', String(params.idrw))
  const url = `${BASE_URL}${query.size ? `?${query.toString()}` : ''}`
  const response = await apiFetchJson<MaybeWrappedList<MasterRt>>(url, { signal: options?.signal })
  return unwrapList(response)
}

export async function listMasterRtDropdown(
  params?: MasterRtDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<MasterRtPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.idrw === 'number' && Number.isFinite(params.idrw)) query.set('idrw', String(params.idrw))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  const response = await apiFetchJson<unknown>(url, { signal: options?.signal })
  const payload = typeof response === 'object' && response !== null && 'data' in response ? (response as { data: unknown }).data : response
  const items = unwrapList(payload as MaybeWrappedList<MasterRt>)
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

export const masterRtApi = {
  list: listMasterRt,
  dropdown: listMasterRtDropdown,
}
