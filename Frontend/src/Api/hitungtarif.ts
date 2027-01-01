import { apiFetchJson, joinUrl } from './http'
import { buildAuthorizationHeaderValue } from './auth'
import { apiV1Url } from './api'

export const HITUNG_TARIF_API_BASE_URL = apiV1Url('hitung-tarif')

export type HitungTarifAuth = { token: string; tokenType?: string }

const withAuthHeaders = (auth?: HitungTarifAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

// ---------------------------------------------------------------------------
// Helper: Build query string from params object
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// API Envelope
// ---------------------------------------------------------------------------
type ApiEnvelope<T> = {
  status: string
  message?: string
  data?: T
}

// ---------------------------------------------------------------------------
// 1. GET /hitung-tarif/kendaraan — List Kendaraan
// ---------------------------------------------------------------------------
export type HitungTarifKendaraanItem = {
  idwp: number
  objekbadanno: string
  namabadan?: string | null
  nmjnspendapatan?: string | null
  wilayah?: string | null
}

export type HitungTarifPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type HitungTarifSearchKey =
  | 'objekbadanno'
  | 'nopollama'
  | 'namabadan'
  | 'namapemilik'
  | 'nikpemilik'
  | 'alamat'
  | 'idkabkokta'
  | 'idkabkota'
  | 'idkecamatan'
  | 'idkelurahan'
  | 'nostnkb'
  | 'nobpkb'
  | 'norangka'
  | 'nomesin'
  | 'warna'
  | 'tipe'
  | 'merk'
  | 'tahunbuat'
  | 'cylinder'
  | 'bbm'
  | 'kdplat'
  | 'tgldaftar'
  | 'awalskp'
  | 'akhirskp'
  | 'nopol'
  | 'nomorpolisi'
  | 'nik'
  | 'kelurahan'
  | 'nmkelurahan'
  | 'kecamatan'
  | 'nmkecamatan'
  | 'kabkota'
  | 'nmkabkota'
  | 'wilayah'

export type HitungTarifKendaraanListParams = {
  search_key?: HitungTarifSearchKey | null
  search_param?: string | null
  search_value?: string | null
  start_date?: string | null
  end_date?: string | null
  is_match?: boolean
  page?: number
  limit?: number
}

export type HitungTarifKendaraanListResponseData = HitungTarifPaginated<HitungTarifKendaraanItem>
export type HitungTarifKendaraanListResponse = ApiEnvelope<HitungTarifKendaraanListResponseData>

// ---------------------------------------------------------------------------
// 2. GET /hitung-tarif/flow — List Flow
// ---------------------------------------------------------------------------
export type HitungTarifFlowItem = {
  kdflow: string
  nmflow: string
  status?: string | null
}

export type HitungTarifFlowListResponse = ApiEnvelope<HitungTarifFlowItem[]>


// ---------------------------------------------------------------------------
// 3. POST /hitung-tarif/pre-calculate — Pre-Calculate Request & Response
// ---------------------------------------------------------------------------
export type PreCalculateRequest = {
  idwp: number
  kdflow: string
  penerbitan_stnk?: boolean
  penerbitan_tnkb?: boolean
  pengesahan_stnk?: boolean
  perpanjangan_stnk?: boolean
  yearcount?: number
}

export type VehicleDetailDTO = {
  idwp: number
  objekbadanno: string
  nopollama?: string | null
  namabadan?: string | null
  namapemilik?: string | null
  nik?: string | null
  alamat?: string | null
  idkabkokta?: number | null
  nmkabkota?: string | null
  idkecamatan?: number | null
  nmkecamatan?: string | null
  idkelurahan?: number | null
  nmkelurahan?: string | null
  jnskendid?: string | null
  merk?: string | null
  tipe?: string | null
  tahunbuat?: number | null
  kodebbm?: string | null
  bbm?: string | null
  cylinder?: number | null
  norangka?: string | null
  nomesin?: string | null
  nobpkb?: string | null
  warna?: string | null
  kdplat?: string | null
  nostnkb?: string | null
  daftarstnk?: string | null
  tglcetakstnk?: string | null
  tglstnk?: string | null
  sdstnk?: string | null
  awalskp?: string | null
  akhirskp?: string | null
  kdguna?: string | null
  kdmilik?: string | null
  kendke?: number | null
  status?: string | null
  stblokir?: string | null
  jnskend?: string | null
}

export type MasaPajakDTO = {
  awalskp?: string | null
  akhirskp?: string | null
  periode?: string | null
  yearcount?: number | null
}

export type PreCalculateResponseData = {
  nmflow: string
  objekbadanno: string
  data_kendaraan: VehicleDetailDTO
  masa_pajak: MasaPajakDTO
  nopollama?: string | null
  namabadan?: string | null
  alamat?: string | null
  kdrek?: string | null
  nmjnspendapatan?: string | null
  tanggal_hitung: string
  options: Record<string, boolean>
  yearcount?: number
}

export type PreCalculateResponse = ApiEnvelope<PreCalculateResponseData>

// ---------------------------------------------------------------------------
// 4. POST /hitung-tarif/calculate — Calculate Request & Response
// ---------------------------------------------------------------------------
export type CalculateRequest = {
  idwp: number
  kdflow: string
  penerbitan_stnk?: boolean
  penerbitan_tnkb?: boolean
  pengesahan_stnk?: boolean
  perpanjangan_stnk?: boolean
  yearcount?: number
  tax_relief_program_id?: number
}

export type TaxComponentResult = {
  component_code: string
  principal: number | string
  penalty: number | string
  principal_relief: number | string
  penalty_relief: number | string
  principal_payable: number | string
  penalty_payable: number | string
  payable: number | string
}

export type AppliedTaxRelief = {
  program_id: number
  program_code: string
  program_name: string
  rule_id: number
  component_code: string
  charge_type: 'PRINCIPAL' | 'PENALTY'
  relief_type: 'DISCOUNT_PERCENT' | 'DISCOUNT_AMOUNT' | 'WAIVE'
  relief_value: number | string
  original_amount: number | string
  relief_amount: number | string
  payable_amount: number | string
}

export type CalculateResponseData = {
  nmflow: string
  objekbadanno: string
  data_kendaraan: VehicleDetailDTO
  masa_pajak: MasaPajakDTO
  nopollama?: string | null
  namabadan?: string | null
  alamat?: string | null
  kdrek?: string | null
  nmjnspendapatan?: string | null
  tanggal_hitung: string
  options: Record<string, boolean>
  yearcount?: number
  pokok_pkb: number | string
  pokok_bbnkb: number | string
  pokok_swdkllj: number | string
  admin_stnk: number | string
  admin_tnkb: number | string
  denda_pkb: number | string
  denda_bbnkb: number | string
  denda_swdkllj: number | string
  denda_admin_stnk: number | string
  jumlah_pokok: number | string
  jumlah_denda: number | string
  jumlah_tagihan: number | string
  jumlah_tagihan_payable?: number | string
  components?: TaxComponentResult[]
  applied_reliefs?: AppliedTaxRelief[]
  alamat2?: string | null
  namatarif?: string | null
}

export type CalculateResponse = ApiEnvelope<CalculateResponseData>

// ---------------------------------------------------------------------------
// 5. POST /hitung-tarif/cetak — Cetak Hitung Tarif Request & Response
// ---------------------------------------------------------------------------
export type CetakHitungTarifRequest = {
  idwp: number
  kdflow: string
  penerbitan_stnk?: boolean
  penerbitan_tnkb?: boolean
  pengesahan_stnk?: boolean
  perpanjangan_stnk?: boolean
  yearcount?: number
  tax_relief_program_id?: number
}

export type CetakHitungTarifResponseData = {
  idwp: number
  kdflow: string
  cetak_payload: CalculateResponseData
}

export type CetakHitungTarifResponse = ApiEnvelope<CetakHitungTarifResponseData>


// ---------------------------------------------------------------------------
// URL Constants
// ---------------------------------------------------------------------------
const KENDARAAN_URL = joinUrl(HITUNG_TARIF_API_BASE_URL, 'kendaraan')
const FLOW_URL = joinUrl(HITUNG_TARIF_API_BASE_URL, 'flow')
const PRE_CALCULATE_URL = joinUrl(HITUNG_TARIF_API_BASE_URL, 'pre-calculate')
const CALCULATE_URL = joinUrl(HITUNG_TARIF_API_BASE_URL, 'calculate')
const CETAK_URL = joinUrl(HITUNG_TARIF_API_BASE_URL, 'cetak')

// ---------------------------------------------------------------------------
// API Object
// ---------------------------------------------------------------------------
export const hitungTarifApi = {
  /**
   * GET /api/v1/hitung-tarif/kendaraan
   * Mendapatkan daftar kendaraan dengan pagination dan pencarian.
   */
  kendaraanList: async (
    params?: HitungTarifKendaraanListParams,
    options?: { auth?: HitungTarifAuth; signal?: AbortSignal },
  ): Promise<HitungTarifKendaraanListResponse> => {
    const url = `${KENDARAAN_URL}${buildQueryString(params as Record<string, unknown>)}`
    return await apiFetchJson<HitungTarifKendaraanListResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },

  /**
   * GET /api/v1/hitung-tarif/flow
   * Mendapatkan daftar flow yang tersedia.
   */
  flowList: async (options?: {
    auth?: HitungTarifAuth
    signal?: AbortSignal
  }): Promise<HitungTarifFlowListResponse> =>
    await apiFetchJson<HitungTarifFlowListResponse>(FLOW_URL, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    }),

  /**
   * POST /api/v1/hitung-tarif/pre-calculate
   * Melakukan pre-kalkulasi tarif — mengembalikan detail kendaraan, masa pajak, dan opsi.
   */
  preCalculate: async (
    payload: PreCalculateRequest,
    options?: { auth?: HitungTarifAuth; signal?: AbortSignal },
  ): Promise<PreCalculateResponse> =>
    await apiFetchJson<PreCalculateResponse>(PRE_CALCULATE_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  /**
   * POST /api/v1/hitung-tarif/calculate
   * Melakukan kalkulasi tarif lengkap — mengembalikan semua komponen tarif dan total tagihan.
   */
  calculate: async (
    payload: CalculateRequest,
    options?: { auth?: HitungTarifAuth; signal?: AbortSignal },
  ): Promise<CalculateResponse> =>
    await apiFetchJson<CalculateResponse>(CALCULATE_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),

  /**
   * POST /api/v1/hitung-tarif/cetak
   * Mencetak hasil hitung tarif.
   */
  cetak: async (
    payload: CetakHitungTarifRequest,
    options?: { auth?: HitungTarifAuth; signal?: AbortSignal },
  ): Promise<CetakHitungTarifResponse> =>
    await apiFetchJson<CetakHitungTarifResponse>(CETAK_URL, {
      method: 'POST',
      headers: withAuthHeaders(options?.auth),
      body: JSON.stringify(payload),
      signal: options?.signal,
    }),
}
