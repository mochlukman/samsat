import { apiV1Url } from './api'
import { apiFetchJson } from './http'
import { unwrapListResponse } from './listResponse'

export type JnsHist = {
  kdhist: string
  nmhist: string
  kdflow?: string | null
  status?: string | null
}

export const listJnsHist = async (options?: { signal?: AbortSignal }): Promise<JnsHist[]> => {
  const payload = await apiFetchJson<unknown>(`${apiV1Url('jnshist')}/`, {
    signal: options?.signal,
  })
  return unwrapListResponse<JnsHist>(payload)
}
