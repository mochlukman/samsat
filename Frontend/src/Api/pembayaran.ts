import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const PEMBAYARAN_API_BASE_URL = apiV1Url('pembayaran')

export type PembayaranAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth?: PembayaranAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

type ApiEnvelope<T> = {
  status: string
  message?: string
  data?: T
}

export type PembayaranPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type PembayaranListItemDTO = {
  idpenetapan: number
  idkohir: number
  nokohir?: string | null
  nopol: string
  pemilik: string
  jenis?: string | null
  tgljatuhtempo?: string | null
  skp?: string | null
  statbayar?: string | null
  status?: string | null
  validjr?: string | null
  validpol?: string | null
  police_approved?: boolean
  lokasi?: string | null
  noseri?: string | null
  kodebayar?: string | null
  ntpd?: string | null
  kodentpd?: string | null
  allow_calculate: boolean
  idbank?: string | null
}

export type PembayaranDetailDTO = {
  idbayar?: number;         
  kodebayar?: string;      
  ntpd?: string;          
  tglkodebayar?: string | null;
  status?: string;
  penyetor?: string;
  nosspd?: string;
  model?: string;
  guna?: string;
  bendahara?: string | null;
  ketuaupt?: string | null;

  // Field yang sudah ada sebelumnya
  idpenetapan: number;
  idkohir: number;
  nokohir?: string | null;
  nopol: string;
  pemilik: string;
  alamat?: string | null;
  norangka?: string | null;
  nomesin?: string | null;
  nobpkb?: string | null;
  nostnk?: string | null;
  tglpenetapan?: string | null;
  tgljatuhtempo?: string | null;
  masaawal?: string | null;
  masaakhir?: string | null;
  validjr?: string | null;
  validpol?: string | null;
  pajakdetail?: PembayaranPajakDetailItemDTO[] | null;
  pajakprovinsi?: Record<string, unknown> | null;
  pajakpokok?: Record<string, unknown> | null;
  denda?: Record<string, unknown> | null;
  total_bayar?: number | string | null;
  statbayar?: string | null;
  kdflow?: string | null;
  nmflow?: string | null;
  lokasi?: string | null;
  kdrek?: string | null;
  nmjnspendapatan?: string | null;
  data_kendaraan?: Record<string, unknown> | null;
  penetapan_oleh?: string | null;
  pembayaran_di?: string | null;
}

export type PembayaranPajakDetailItemDTO = {
  tanggal: string | null
  tbp: string
  jenis: string
  pokok: number | string
  denda: number | string
  noseri: string
}

export type ProcessPembayaranRequest = {
  idpenetapan: number
  idkohir: number
  tglbayar: string
  jmlbayar: number | string
  noseri?: string | null
  idbendahara?: number | null
  is_calculate_all_skp?: boolean
}

export type UpdateNoSeriRequest = {
  idkohir: number
  noseri: string
}

export type CetakPembayaranRequest = {
  kodebayar: string
  tipecetak?: string
}

export type UpdateNoSeriResponseData = {
  idbayar: number
  noseri: string
}

export type ProcessPembayaranResponseData = {
  idpenetapan: number
  kodebayar: string
  tglbayar: string
  jmlbayar: number | string
  statbayar: string
}

export type ValidasiResponseData = {
  idpenetapan: number
  field: 'validjr' | 'validpol' | string
  value: string
  validated_by: string
}

export type PembayaranListResponse = ApiEnvelope<PembayaranPaginated<PembayaranListItemDTO>>
export type PembayaranDetailResponse = ApiEnvelope<PembayaranDetailDTO>
export type UpdateNoSeriResponse = ApiEnvelope<UpdateNoSeriResponseData>
export type ProcessPembayaranResponse = ApiEnvelope<ProcessPembayaranResponseData>
export type ValidasiResponse = ApiEnvelope<ValidasiResponseData>
export type BatalPembayaranResponse = ApiEnvelope<never>
export type CetakPembayaranResponse = ApiEnvelope<PembayaranDetailDTO>

export type PembayaranDetailParams = {
  is_calculate_all_skp?: boolean
}

export type PembayaranListParams = {
  nopol?: string | null
  nokohir?: string | null
  nomor_lama?: string | null
  nama_pemilik?: string | null
  alamat_pemilik?: string | null
  skp?: string | null
  tglpenetapan?: string | null
  tgljatuhtempo?: string | null
  tglproses_awal?: string | null
  tglproses_akhir?: string | null
  tglbayar?: string | null
  noseri?: string | null
  kodebayar?: string | null
  kode_ntpd?: string | null
  kb_aktif?: boolean
  kb_expired?: boolean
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

const COLLECTION_URL = PEMBAYARAN_API_BASE_URL
const PROCESS_URL = joinUrl(PEMBAYARAN_API_BASE_URL, 'process')
const CETAK_URL = joinUrl(PEMBAYARAN_API_BASE_URL, 'cetak')
const UPDATE_NOSERI_URL = joinUrl(PEMBAYARAN_API_BASE_URL, 'update-noseri')

export const pembayaranApi = {
  list: async (
    params?: PembayaranListParams,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal },
  ): Promise<PembayaranListResponse> => {
    const url = `${COLLECTION_URL}${buildQueryString(params)}`
    return await apiFetchJson<PembayaranListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  updateNoSeri: async (
    payload: UpdateNoSeriRequest,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal },
  ): Promise<UpdateNoSeriResponse> =>
    await apiFetchJson<UpdateNoSeriResponse>(UPDATE_NOSERI_URL, {
      method: 'PATCH',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  detail: async (
    idpenetapan: number,
    options?: {
      params?: PembayaranDetailParams
      auth?: PembayaranAuth
      signal?: AbortSignal
    },
  ): Promise<PembayaranDetailResponse> => {
    const url = `${joinUrl(PEMBAYARAN_API_BASE_URL, `${idpenetapan}/detail`)}${buildQueryString(
      options?.params,
    )}`
    return await apiFetchJson<PembayaranDetailResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  validasiJr: async (
    idpenetapan: number,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal; cancel?: boolean },
  ): Promise<ValidasiResponse> => {
    const url = joinUrl(PEMBAYARAN_API_BASE_URL, `${idpenetapan}/validasi-jr`) + (options?.cancel ? "?cancel=true" : "")
    return await apiFetchJson<ValidasiResponse>(url, {
      method: 'PATCH',
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  validasiPolisi: async (
    idpenetapan: number,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal; cancel?: boolean },
  ): Promise<ValidasiResponse> => {
    const url = joinUrl(PEMBAYARAN_API_BASE_URL, `${idpenetapan}/validasi-polisi`) + (options?.cancel ? "?cancel=true" : "")
    return await apiFetchJson<ValidasiResponse>(url, {
      method: 'PATCH',
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  process: async (
    payload: ProcessPembayaranRequest,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal },
  ): Promise<ProcessPembayaranResponse> =>
    await apiFetchJson<ProcessPembayaranResponse>(PROCESS_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  cetak: async (
    payload: CetakPembayaranRequest,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal },
  ): Promise<CetakPembayaranResponse> =>
    await apiFetchJson<CetakPembayaranResponse>(CETAK_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  batal: async (
    idpenetapan: number,
    options?: { auth?: PembayaranAuth; signal?: AbortSignal },
  ): Promise<BatalPembayaranResponse> => {
    const url = joinUrl(PEMBAYARAN_API_BASE_URL, `${idpenetapan}/batal`)
    return await apiFetchJson<BatalPembayaranResponse>(url, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },
}
