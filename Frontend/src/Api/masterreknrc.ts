import { apiV1Url } from './api'
import { apiFetchJson } from './http'

export type MasterRekNrc = {
  idreknrc: number
  kdrek: string
  mtglevel: string | null
  nmrek: string | null
  rek_type: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export const masterRekNrcApi = {
  list: (options?: { signal?: AbortSignal }): Promise<MasterRekNrc[]> =>
    apiFetchJson<MasterRekNrc[]>(`${apiV1Url('masterreknrc')}/`, { signal: options?.signal }),
}
