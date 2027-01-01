import { apiV1Url } from './api'
import { buildAuthorizationHeaderValue } from './auth'
import { apiFetchJson, joinUrl } from './http'

export const MASTERFLOW_API_BASE_URL = apiV1Url('masterflow')

export type MasterFlowAuth = { token: string; tokenType?: string }

export type MasterFlowOptions = {
  auth?: MasterFlowAuth
  signal?: AbortSignal
}

export type MasterFlowDTO = {
  kdflow: string
  nmflow: string
  pkb: string | null
  bbn1: string | null
  bbn2: string | null
  swd: string | null
  atbkend: string | null
  flowjr: string | null
  stnkbaru: string | null
  tnkb: string | null
  sahstnk: string | null
  perpanjangstnk: string | null
  potongan: string | null
  bataslayanan: number | null
  satuan: string | null
  status: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterFlowCreateRequest = {
  kdflow: string
  nmflow: string
  pkb?: string | null
  bbn1?: string | null
  bbn2?: string | null
  swd?: string | null
  atbkend?: string | null
  flowjr?: string | null
  stnkbaru?: string | null
  tnkb?: string | null
  sahstnk?: string | null
  perpanjangstnk?: string | null
  potongan?: string | null
  bataslayanan?: number | null
  satuan?: string | null
  status?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterFlowUpdateRequest = Partial<Omit<MasterFlowCreateRequest, 'kdflow' | 'created_by'>>

export type MasterFlowDeleteResponse = { message: string }

const withAuthHeaders = (auth?: MasterFlowAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

export const masterFlowApi = {
  getAll: async (options?: MasterFlowOptions): Promise<MasterFlowDTO[]> =>
    await apiFetchJson<MasterFlowDTO[]>(joinUrl(MASTERFLOW_API_BASE_URL, ''), {
      method: 'GET',
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    }),

  getById: async (kdflow: string, options?: MasterFlowOptions): Promise<MasterFlowDTO> =>
    await apiFetchJson<MasterFlowDTO>(
      joinUrl(MASTERFLOW_API_BASE_URL, encodeURIComponent(kdflow)),
      {
        method: 'GET',
        headers: withAuthHeaders(options?.auth),
        signal: options?.signal,
      },
    ),

  create: async (
    request: MasterFlowCreateRequest,
    options?: MasterFlowOptions,
  ): Promise<MasterFlowDTO> =>
    await apiFetchJson<MasterFlowDTO>(joinUrl(MASTERFLOW_API_BASE_URL, ''), {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(request),
      signal: options?.signal,
    }),

  update: async (
    kdflow: string,
    request: MasterFlowUpdateRequest,
    options?: MasterFlowOptions,
  ): Promise<MasterFlowDTO> =>
    await apiFetchJson<MasterFlowDTO>(
      joinUrl(MASTERFLOW_API_BASE_URL, encodeURIComponent(kdflow)),
      {
        method: 'PUT',
        headers: withAuthHeaders(options?.auth),
        body: JSON.stringify(request),
        signal: options?.signal,
      },
    ),

  delete: async (
    kdflow: string,
    options?: MasterFlowOptions,
  ): Promise<MasterFlowDeleteResponse> =>
    await apiFetchJson<MasterFlowDeleteResponse>(
      joinUrl(MASTERFLOW_API_BASE_URL, encodeURIComponent(kdflow)),
      {
        method: 'DELETE',
        headers: withAuthHeaders(options?.auth),
        signal: options?.signal,
      },
    ),
}
