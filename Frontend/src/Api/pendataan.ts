import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const PENDATAAN_API_BASE_URL = apiV1Url('pendataan')

export type PendataanAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth?: PendataanAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

type ApiEnvelope<T> = {
  status: string
  message?: string
  data: T
}

export type PendataanStatusCode = '1' | '2' | '3' | '4'

export type PendataanHistoryStatus =
  | 'TERDATA'
  | 'SKP'
  | 'SKP_KETETAPAN'
  | 'KB'
  | (string & {})

export type PendataanFlowDTO = {
  kdflow: string
  nmflow: string
}

export type PendataanAntreanDTO = {
  idwp: number
  nopol: string
  pemilik: string
  lokasi_bayar: string
  diajukan: string
}

export type PendataanNopolSearchDTO = {
  idwp: number
  nopol: string
  pemilik: string
  obn: string
  objekbadanid: number | null
  jenis: string
  tgldaftar: string | null
  koderek: string | null
  noktp: string | null
  alamatbadan: string | null
  kelurahan: string | null
  kecamatan: string | null
  wilayah: string
  status_label: string
}

export type PendataanKendaraanDTO = {
  idwp: number
  nopol: string
  pemilik: string
  jenis: string
  wilayah: string
  status_label: string
  status_code: PendataanStatusCode | (string & {})
  is_blokir: boolean
  is_stnk_valid: boolean
}

export type PendataanHistoryDTO = {
  idpendataan: number
  spt: string
  idwpdata: number
  tglpendataan?: string | null
  masaawal?: string | null
  masaakhir?: string | null
  tarifpjk: number | string
  kdflow?: string | null
  status: PendataanHistoryStatus
}

export type MasaPajakDetailDTO = {
  awal: string
  akhir: string
  pajak: number | string
  denda?: number | string
  status?: string | null
}

export type CalculateTaxRequest = {
  idwp?: number
  idwpdata?: number
  kdflow: string
  is_luar_wilayah: boolean
  is_match: boolean
}

export type CalculateTaxVehicleDataDTO = {
  jnskendid?: string | null
  jnskend?: string | null
  cylinder?: number | null
  bbm?: string | null
  tahunbuat?: number | null
  warna?: string | null
  kendke?: number | null
  guna?: string | null
  merk?: string | null
  tipe?: string | null
}

export type CalculateTaxResponseData = {
  spt: string
  nopol: string
  data_kendaraan: CalculateTaxVehicleDataDTO
  namabadan?: string | null
  alamat?: string | null
  norangka?: string | null
  nomesin?: string | null
  nobpkb?: string | null
  nostnkb?: string | null
  awalskp?: string | null
  akhirskp?: string | null
  tglstnk?: string | null
  sdstnk?: string | null
  lastskp?: string | null
  kdrek?: string | null
  nmjnspendapatan?: string | null
  masa_pajak: MasaPajakDetailDTO[]
  total_pajak: number | string
  total_denda: number | string
  grand_total: number | string
}

export type SavePendataanRequest = {
  idwp?: number
  idwpdata?: number
  kdflow: string
  spt: string
  is_luar_wilayah: boolean
  masa_pajak_details: MasaPajakDetailDTO[]
}

export type SavePendataanResponseData = {
  idpendataan: number
}

export type PendataanPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type PendataanHistoryListResponse = ApiEnvelope<PendataanPaginated<PendataanHistoryDTO>>
export type PendataanAntreanListResponse = ApiEnvelope<PendataanPaginated<PendataanAntreanDTO>>
export type PendataanPengajuanListResponse = ApiEnvelope<PendataanPaginated<PendataanAntreanDTO>>
export type PendataanNopolSearchResponse = ApiEnvelope<PendataanNopolSearchDTO>
export type PendataanFlowListResponse = ApiEnvelope<PendataanFlowDTO[]>
export type PendataanKendaraanResponse = ApiEnvelope<PendataanKendaraanDTO[]>
export type CalculateTaxResponse = ApiEnvelope<CalculateTaxResponseData>
export type SavePendataanResponse = ApiEnvelope<SavePendataanResponseData>

export type PendataanHistoryListParams = {
  id_wp: number
  page?: number
  limit?: number
  sort?: string
  order?: 'asc' | 'desc' | (string & {})
}

export type PendataanAntreanListParams = {
  nopol?: string | null
  is_match?: boolean
  luar_wilayah?: boolean
  page?: number
  limit?: number
}

export type PendataanPengajuanListParams = {
  page?: number
  limit?: number
}

export type PendataanNopolSearchParams = {
  nopol: string
  luar_wilayah?: boolean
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

const COLLECTION_URL = PENDATAAN_API_BASE_URL
const SAVE_URL = joinUrl(PENDATAAN_API_BASE_URL, '/')
const FLOW_URL = joinUrl(PENDATAAN_API_BASE_URL, 'flow')
const ANTREAN_URL = joinUrl(PENDATAAN_API_BASE_URL, 'antrean')
const PENGAJUAN_URL = joinUrl(PENDATAAN_API_BASE_URL, 'pengajuan_pendataan')
const SEARCH_NOPOL_URL = joinUrl(PENDATAAN_API_BASE_URL, 'search-nopol')
const KENDARAAN_URL = joinUrl(PENDATAAN_API_BASE_URL, 'kendaraan')
const CALCULATE_URL = joinUrl(PENDATAAN_API_BASE_URL, 'calculate')

export const pendataanApi = {
  historyList: async (
    params: PendataanHistoryListParams,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<PendataanHistoryListResponse> => {
    const url = `${COLLECTION_URL}${buildQueryString(params)}`
    return await apiFetchJson<PendataanHistoryListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  flowList: async (options?: {
    auth?: PendataanAuth
    signal?: AbortSignal
  }): Promise<PendataanFlowListResponse> =>
    await apiFetchJson<PendataanFlowListResponse>(FLOW_URL, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    }),

  antreanList: async (
    params?: PendataanAntreanListParams,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<PendataanAntreanListResponse> => {
    const url = `${ANTREAN_URL}${buildQueryString(params)}`
    return await apiFetchJson<PendataanAntreanListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  pengajuanList: async (
    params?: PendataanPengajuanListParams,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<PendataanPengajuanListResponse> => {
    const url = `${PENGAJUAN_URL}${buildQueryString(params)}`
    return await apiFetchJson<PendataanPengajuanListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  searchNopol: async (
    params: PendataanNopolSearchParams,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<PendataanNopolSearchResponse> => {
    const url = `${SEARCH_NOPOL_URL}${buildQueryString(params)}`
    return await apiFetchJson<PendataanNopolSearchResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  kendaraanDetail: async (
    idwp: number,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<PendataanKendaraanResponse> => {
    const url = `${KENDARAAN_URL}${buildQueryString({ idwp })}`
    return await apiFetchJson<PendataanKendaraanResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  calculateTax: async (
    payload: CalculateTaxRequest,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<CalculateTaxResponse> =>
    await apiFetchJson<CalculateTaxResponse>(CALCULATE_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  save: async (
    payload: SavePendataanRequest,
    options?: { auth?: PendataanAuth; signal?: AbortSignal },
  ): Promise<SavePendataanResponse> =>
    await apiFetchJson<SavePendataanResponse>(SAVE_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),
}
