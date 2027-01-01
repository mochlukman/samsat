import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const KETETAPAN_API_BASE_URL = apiV1Url('ketetapan')

export type KetetapanAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth?: KetetapanAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

type ApiEnvelope<T> = {
  status: string
  message?: string
  data?: T
}

export type KetetapanPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type KetetapanListItemDTO = {
  idpenetapan: number
  idkohir: number
  nokohir?: string | null
  nopol: string
  tnk?: string | null
  pemilik: string
  jenis?: string | null
  tglpenetapan?: string | null
  tgljatuhtempo?: string | null
  lokasi?: string | null
  denda?: number | string | null
}

export type KetetapanVehicleDataDTO = {
  jnskendid?: string | null
  jnskend?: string | null
  cylinder?: number | null
  bbm?: string | null
  tahunbuat?: number | null
  warna?: string | null
  merk?: string | null
  tipe?: string | null
}

export type KetetapanDetailDTO = {
  idpenetapan: number
  idkohir: number
  nokohir?: string | null
  nopol: string
  pemilik: string
  tglpenetapan?: string | null
  tgljatuhtempo?: string | null
  tgldenda?: string | null
  masaawal?: string | null
  masaakhir?: string | null
  tarifpajak?: number | string | null
  denda?: number | string | null
  opsprov?: number | string | null
  opskota?: number | string | null
  kdflow?: string | null
  nmflow?: string | null
  lokasi?: string | null
  statbayar?: string | null
  nostnk?: string | null
  norangka?: string | null
  nomesin?: string | null
  nobpkb?: string | null
  alamat?: string | null
  skp?: string | null
  user_penetapan?: string | null
  kdrek?: string | null
  nmjnspendapatan?: string | null
  keterangan?: string | null
  data_kendaraan?: KetetapanVehicleDataDTO | (Record<string, unknown> & {}) | null
}

export type UpdateDendaRequest = {
  denda: number
  tgldenda: string
  keterangan: string | null
}

export type UpdateDendaResponseData = {
  idpenetapan: number
  denda: number | string
}

export type CalculateDendaResponse = ApiEnvelope<{
  idpenetapan: number
  tgl_hitung: string
  denda: number | string
}>

export type KetetapanListResponse = ApiEnvelope<KetetapanPaginated<KetetapanListItemDTO>>
export type KetetapanDetailResponse = ApiEnvelope<KetetapanDetailDTO>
export type UpdateDendaResponse = ApiEnvelope<UpdateDendaResponseData>
export type DeleteKetetapanResponse = ApiEnvelope<never>

export type KetetapanListParams = {
  nopol?: string | null
  idkohir?: string | null
  nokohir?: string | null
  nomor_lama?: string | null
  nama_pemilik?: string | null
  alamat_pemilik?: string | null
  tglpenetapan?: string | null
  tgljatuhtempo?: string | null
  tglproses_awal?: string | null
  tglproses_akhir?: string | null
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

const COLLECTION_URL = KETETAPAN_API_BASE_URL

export const ketetapanApi = {
  list: async (
    params?: KetetapanListParams,
    options?: { auth?: KetetapanAuth; signal?: AbortSignal },
  ): Promise<KetetapanListResponse> => {
    const url = `${COLLECTION_URL}${buildQueryString(params)}`
    return await apiFetchJson<KetetapanListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  detail: async (
    idpenetapan: number,
    options?: { auth?: KetetapanAuth; signal?: AbortSignal },
  ): Promise<KetetapanDetailResponse> => {
    const url = joinUrl(KETETAPAN_API_BASE_URL, `${idpenetapan}/detail`)
    return await apiFetchJson<KetetapanDetailResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  calculateDenda: async (
    idpenetapan: number,
    tglHitung: string,
    options?: { auth?: KetetapanAuth; signal?: AbortSignal },
  ): Promise<CalculateDendaResponse> =>
    await apiFetchJson<CalculateDendaResponse>(
      joinUrl(KETETAPAN_API_BASE_URL, `${idpenetapan}/hitung_denda`),
      {
        method: 'POST',
        headers: withAuthHeaders(options?.auth),
        body: JSON.stringify({ tgl_hitung: tglHitung }),
        signal: options?.signal,
      },
    ),

  updateDenda: async (
    idpenetapan: number,
    payload: UpdateDendaRequest,
    options?: { auth?: KetetapanAuth; signal?: AbortSignal },
  ): Promise<UpdateDendaResponse> =>
    await apiFetchJson<UpdateDendaResponse>(joinUrl(KETETAPAN_API_BASE_URL, String(idpenetapan)), {
      method: 'PATCH',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  delete: async (
    idpenetapan: number,
    options?: { auth?: KetetapanAuth; signal?: AbortSignal },
  ): Promise<DeleteKetetapanResponse> =>
    await apiFetchJson<DeleteKetetapanResponse>(joinUrl(KETETAPAN_API_BASE_URL, String(idpenetapan)), {
      method: 'DELETE',
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    }),
}
