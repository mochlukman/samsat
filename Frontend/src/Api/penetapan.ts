import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const PENETAPAN_API_BASE_URL = apiV1Url('penetapan')

export type PenetapanAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth?: PenetapanAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

type ApiEnvelope<T> = {
  status: string
  message?: string
  data: T
}

export type PenetapanPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type PenetapanPendingDTO = {
  idpendataan: number
  idwpdata: number
  nopol: string
  pemilik: string
  wilayah: string
  masaawal?: string | null
  masaakhir?: string | null
  tglpendataan?: string | null
  uptd: string
}

export type PenetapanVehicleDataDTO = {
  jnskendid?: string | null
  cylinder?: number | null
  bbm?: string | null
  tahunbuat?: number | null
  warna?: string | null
  merk?: string | null
  tipe?: string | null
}

export type PenetapanPajakProvinsiDTO = {
  pkb: number | string
  bbnkb?: number | string
  opsenpkb?: number | string
  opsenbbnkb?: number | string
  totalprovinsi: number | string
  totalopsen: number | string
  grandtotal: number | string
}

export type PenetapanPajakPokokDTO = {
  pokokpkb: number | string
  pokokbbnkb?: number | string
  pokokswdkljj?: number | string
  pokokpnbp?: number | string
  total: number | string
}

export type PenetapanPendataanDetailDTO = {
  uptd: string
  tglpendataan: string
  awal: string
  akhir: string
  kdflow: string
  nmflow: string
  jatuhtempo: string
}

export type PenetapanDetailDTO = {
  idpendataan: number
  idwpdata: number
  nopol: string
  spt: string
  kdflow: string
  data_kendaraan: PenetapanVehicleDataDTO | (Record<string, unknown> & {})
  namabadan?: string | null
  alamat?: string | null
  nobpkb: string
  nostnk: string
  norangka: string
  nomesin: string
  tglstnk: string
  sdstnk: string
  kdrek?: string | null
  nmjnspendapatan?: string | null
  pendataan?: PenetapanPendataanDetailDTO | null
  pajakprovinsi?: PenetapanPajakProvinsiDTO | null
  pajakpokok?: PenetapanPajakPokokDTO | null
}

export type ProcessPenetapanRequest = {
  idpendataan: number
  idwpdata: number
  tglpenetapan: string
  tgljatuhtempo: string
  pajakprovinsi: PenetapanPajakProvinsiDTO
  pajakpokok: PenetapanPajakPokokDTO
}

export type ProcessPenetapanResponseData = {
  idpenetapan: number
  idkohir: number
  nokohir: string
}

export type DeletePendataanRequest = {
  nopol: string
  idpendataan: number
}

export type PendataanSptDTO = {
  spt: string
  obyekbadanid: number
  idpendataan: number
  masaawal: string | null
  masaakhir: string | null
}

export type PenetapanPendingListResponse = ApiEnvelope<PenetapanPaginated<PenetapanPendingDTO>>
export type PenetapanDetailResponse = ApiEnvelope<PenetapanDetailDTO>
export type ProcessPenetapanResponse = ApiEnvelope<ProcessPenetapanResponseData>
export type DeletePendataanResponse = ApiEnvelope<PendataanSptDTO[]>

export type PenetapanPendingListParams = {
  nopol?: string | null
  is_match?: boolean
  page?: number
  limit?: number
}

const buildQueryString = (params?: Record<string, unknown>) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (!trimmed) return
      query.set(key, trimmed)
      return
    }
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

const COLLECTION_URL = PENETAPAN_API_BASE_URL
const PROCESS_URL = joinUrl(PENETAPAN_API_BASE_URL, 'process')
const PENDATAAN_URL = joinUrl(PENETAPAN_API_BASE_URL, 'pendataan')

export const penetapanApi = {
  pendingList: async (
    params?: PenetapanPendingListParams,
    options?: { auth?: PenetapanAuth; signal?: AbortSignal },
  ): Promise<PenetapanPendingListResponse> => {
    const url = `${COLLECTION_URL}${buildQueryString(params)}`
    return await apiFetchJson<PenetapanPendingListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  detail: async (
    idpendataan: number,
    options?: { auth?: PenetapanAuth; signal?: AbortSignal },
  ): Promise<PenetapanDetailResponse> => {
    const url = joinUrl(PENETAPAN_API_BASE_URL, `${idpendataan}/detail`)
    return await apiFetchJson<PenetapanDetailResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  process: async (
    payload: ProcessPenetapanRequest,
    options?: { auth?: PenetapanAuth; signal?: AbortSignal },
  ): Promise<ProcessPenetapanResponse> =>
    await apiFetchJson<ProcessPenetapanResponse>(PROCESS_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  deletePendataan: async (
    payload: DeletePendataanRequest,
    options?: { auth?: PenetapanAuth; signal?: AbortSignal },
  ): Promise<DeletePendataanResponse> =>
    await apiFetchJson<DeletePendataanResponse>(PENDATAAN_URL, {
      method: 'DELETE',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),
}
