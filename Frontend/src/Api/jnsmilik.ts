import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'

export type JnsMilik = {
  kdmilik: string
  milik: string
  bpkpid: string
  status?: string | null
  created_at?: string
  created_by?: string | null
  updated_at?: string
  updated_by?: string | null
}

export type JnsMilikPaginatedResponse = {
  total: number
  items: JnsMilik[]
}

const BASE_URL = `${apiV1Url('jnsmilik')}/`

export type JnsMilikListParams = {
  page?: number
  limit?: number
  search?: string
}

export type JnsMilikDropdownParams = {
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

export async function listJnsMilik(params?: JnsMilikListParams, options?: { signal?: AbortSignal }): Promise<JnsMilik[]> {
  const query = new URLSearchParams()
  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())
  const url = `${BASE_URL}${query.size ? `?${query.toString()}` : ''}`
  const response = await apiFetchJson<MaybeWrappedList<JnsMilik>>(url, { signal: options?.signal })
  return unwrapList(response)
}

export async function listJnsMilikDropdown(
  params?: JnsMilikDropdownParams,
  options?: { signal?: AbortSignal },
): Promise<JnsMilikPaginatedResponse> {
  const query = new URLSearchParams()

  if (typeof params?.page === 'number' && Number.isFinite(params.page)) query.set('page', String(params.page))
  if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) query.set('limit', String(params.limit))
  if (typeof params?.search === 'string' && params.search.trim() !== '') query.set('search', params.search.trim())

  const url = joinUrl(BASE_URL, `dropdown${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<JnsMilikPaginatedResponse>(url, { signal: options?.signal })
}

export async function getJnsMilikById(kdmilik: string, options?: { signal?: AbortSignal }): Promise<JnsMilik> {
  const response = await apiFetchJson<MaybeWrappedItem<JnsMilik>>(joinUrl(BASE_URL, encodeURIComponent(kdmilik)), {
    signal: options?.signal,
  })
  return unwrapItem(response)
}

export const jnsMilikApi = {
  list: listJnsMilik,
  dropdown: listJnsMilikDropdown,
  getById: getJnsMilikById,
}
