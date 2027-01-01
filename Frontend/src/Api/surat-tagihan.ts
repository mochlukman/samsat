import { apiV1Url } from './api'
import { buildAuthorizationHeaderValue } from './auth'
import { apiFetchJson, joinUrl } from './http'
import type { CalculateResponseData } from './hitungtarif'

export const SURAT_TAGIHAN_API_BASE_URL = apiV1Url('surat-tagihan')

export type SuratTagihanAuth = { token: string; tokenType?: string }

export type SuratTagihanOptions = {
  auth?: SuratTagihanAuth
  signal?: AbortSignal
}

export type SuratTagihanResponse<T> = {
  status: string
  data: T
}

export type SuratTagihanPaginated<T> = {
  total: number
  page: number
  limit: number
  items: T[]
}

export type SuratTagihanEligibleTaxpayerDTO = {
  nopol: string
  pemilik: string
  jenis: string
  wilayah: string
  masaakhir: string
  idwp: number
  count: number
}

export type SuratTagihanVehicleDetailDTO = {
  jnskendid: string
  jnskend: string
  cylinder: string
  thnbuat: string
  warna: string
  bbm: string
  kendke: number
  jnsguna: string
  merk: string
  namatarif: string
}

export type SuratTagihanTaxpayerDetailDTO = {
  nopol: string
  vehicle_detail: SuratTagihanVehicleDetailDTO
  masaakhir: string
  pemilik: string
  alamat: string
  koderekening?: string | null
  statusbayar?: string | null
  idpenagihan?: number | null
  nopollama?: string | null
  masa_pajak?: {
    awalskp?: string | null
    akhirskp?: string | null
    periode?: string | null
    yearcount?: number | null
    remainingmonths?: number | null
  } | null
}

export type SuratTagihanDTO = {
  no: number
  masaawal: string
  masaakhir: string
  tglteguran: string
  tglreward?: string | null
  penandatanganan: string
  petugas: string
  tagihan: number | string
  tglbuat?: string | null
  status: string
}

export type SuratTagihanListItemDTO = {
  nopol: string
  pemilik: string
  jenis: string
  wilayah: string
  status: string
  akhirskp?: string | null
  count: number
  idpenagihan: number
}

export type SuratTagihanDetailData = {
  surat_tagihan_header: SuratTagihanTaxpayerDetailDTO
  surat_tagihan_details: SuratTagihanDTO[]
}

export type SuratTagihanEligibleTaxpayersParams = {
  search_key?: string | null
  search_value?: string | null
  page?: number
  limit?: number
}

export type SuratTagihanListParams = SuratTagihanEligibleTaxpayersParams & {
  /** Kode kdststagih dari endpoint /status. */
  status?: string
  /** Tanggal dalam format YYYY-MM-DD. */
  start_date?: string | null
  /** Tanggal dalam format YYYY-MM-DD. */
  end_date?: string | null
}

export type SuratTagihanCreateRequest = {
  kdflow: string
  yearcount: number
  idwp: number
  masawal: string
  masaakhir: string
  tglhitung: string
  pokokpkb: number | string
  pokokbbn: number | string
  pokokswd: number | string
  dendapkb: number | string
  dendabbn: number | string
  dendaswd: number | string
  idpetugas: number
  idpenandatanganan: number
}

export type SuratTagihanCreateResponseData = {
  idpenagihan?: number
  objekbadanno: string
  namabadan: string
  alamat: string
  telepon: string
  merktype: string
  masapajak: string
  pokokpkb: number | string
  dendapkb: number | string
  pokokswd: number | string
  dendaswd: number | string
  total: number | string
  tglteguran: string
  nama_penandatanganan: string
  nip_penandatangan: string
  nama_petugas: string
  namaupt: string
}

/** Data surat tagihan yang disiapkan backend untuk proses cetak. */
export type SuratTagihanCetakResponseData = SuratTagihanCreateResponseData

export type SuratTagihanCetakLaporanParams = {
  tipe: 'rekap' | 'rincian' | 'reward'
  is_paid: boolean
  /** Tanggal dalam format YYYY-MM-DD. */
  tglsurat_start: string
  /** Tanggal dalam format YYYY-MM-DD. */
  tglsurat_end: string
  idpenandatangan?: number | null
  idwilayah?: number | null
}

type SuratTagihanLaporanHeader = {
  namaupt: string
  header_text: string
  tglsurat_start: string
  tglsurat_end: string
  nama_penandatanganan: string | null
  nip_penandatanganan: string | null
}

export type SuratTagihanLaporanRincianData = {
  header: SuratTagihanLaporanHeader & {
    tagihan_total_masa: number
    tagihan_total_jumlah: number | string
    bayar_total_masa: number
    bayar_total_jumlah: number | string
  }
  detail: Array<{
    no: number
    no_stpd: string
    nopol: string
    tagihan_tanggal: string
    tagihan_masa: string
    tagihan_jumlah: number | string
    bayar_tanggal: string
    bayar_masa: string
    bayar_jumlah: number | string
    petugas: string
  }>
}

export type SuratTagihanLaporanRekapRewardData = {
  header: SuratTagihanLaporanHeader & {
    stpd_penagihan_total: number
    stpd_terbayar_total: number
    skp_terbayar_r2_total: number
    skp_terbayar_r4_total: number
    skp_terbayar_jumlah_total: number
    reward_r2_total: number
    reward_r4_total: number
    reward_jumlah_total: number
  }
  detail: Array<{
    no: number
    penagih: string
    stpd_penagihan: number
    stpd_terbayar: number
    skp_terbayar_r2: number
    skp_terbayar_r4: number
    skp_terbayar_jumlah: number
    reward_r2: number
    reward_r4: number
    reward_jumlah: number
  }>
}

export type SuratTagihanCetakLaporanResponse = SuratTagihanResponse<
  SuratTagihanLaporanRincianData | SuratTagihanLaporanRekapRewardData
>

export type SuratTagihanUpdateRequest = {
  status?: string | null
  tglsurat?: string | null
  tglstatus?: string | null
  penandatanganan?: string | null
  petugas?: string | null
  dokumen?: File | null
  tglreward?: string | null
  tglpaid?: string | null
}

export type SuratTagihanCalculateRequest = {
  kdflow: string
  yearcount: number
  calculation_date: string
}

export type SuratTagihanCreateResponse = SuratTagihanResponse<SuratTagihanCreateResponseData>
export type SuratTagihanCetakResponse = SuratTagihanResponse<SuratTagihanCetakResponseData>
export type SuratTagihanUpdateResponse = SuratTagihanResponse<{ idpenagihan: number }>
export type SuratTagihanCalculateResponse = SuratTagihanResponse<CalculateResponseData>

export type SuratTagihanEligibleTaxpayersResponse = SuratTagihanResponse<
  SuratTagihanPaginated<SuratTagihanEligibleTaxpayerDTO>
>
export type SuratTagihanVehicleDetailResponse = SuratTagihanResponse<SuratTagihanTaxpayerDetailDTO>
export type SuratTagihanDetailResponse = SuratTagihanResponse<SuratTagihanDetailData>
export type SuratTagihanListResponse = SuratTagihanResponse<
  SuratTagihanPaginated<SuratTagihanListItemDTO>
>
export type SuratTagihanStatusesResponse = SuratTagihanResponse<
  Array<{ kdststagih: string | null; uraian: string | null }>
>

const buildQueryString = (params?: Record<string, unknown>) => {
  const query = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

const withAuthHeaders = (auth?: SuratTagihanAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

export const suratTagihanApi = {
  create: async (
    request: SuratTagihanCreateRequest,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanCreateResponse> =>
    await apiFetchJson<SuratTagihanCreateResponse>(
      `${SURAT_TAGIHAN_API_BASE_URL}/`,
      {
        method: 'POST',
        headers: withAuthHeaders(options?.auth),
        body: JSON.stringify(request),
        signal: options?.signal,
      },
    ),

  update: async (
    id_penagihan: number,
    request: SuratTagihanUpdateRequest,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanUpdateResponse> => {
    const body = new FormData()
    Object.entries(request).forEach(([key, value]) => {
      if (value === undefined || value === null) return
      if (key === 'dokumen' && typeof File !== 'undefined' && value instanceof File) body.append(key, value)
      else if (key !== 'dokumen') body.append(key, String(value))
    })

    return await apiFetchJson<SuratTagihanUpdateResponse>(
      joinUrl(SURAT_TAGIHAN_API_BASE_URL, String(id_penagihan)),
      {
        method: 'PATCH',
        headers: withAuthHeaders(options?.auth),
        body,
        signal: options?.signal,
      },
    )
  },

  calculateTariff: async (
    idwp: number,
    request: SuratTagihanCalculateRequest,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanCalculateResponse> =>
    await apiFetchJson<SuratTagihanCalculateResponse>(
      joinUrl(SURAT_TAGIHAN_API_BASE_URL, `hitung-tarif/${idwp}`),
      {
        method: 'POST',
        headers: withAuthHeaders(options?.auth),
        body: JSON.stringify(request),
        signal: options?.signal,
      },
    ),

  eligibleTaxpayers: async (
    params?: SuratTagihanEligibleTaxpayersParams,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanEligibleTaxpayersResponse> =>
    await apiFetchJson<SuratTagihanEligibleTaxpayersResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'eligible-taxpayers')}${buildQueryString(params)}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),

  vehicleDetail: async (
    idwp: number,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanVehicleDetailResponse> =>
    await apiFetchJson<SuratTagihanVehicleDetailResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'vehicle-detail')}${buildQueryString({ idwp })}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),

  detail: async (
    id_penagihan: number,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanDetailResponse> =>
    await apiFetchJson<SuratTagihanDetailResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'detail')}${buildQueryString({ id_penagihan })}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),

  cetak: async (
    idpenagihan: number,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanCetakResponse> => {
    if (!Number.isSafeInteger(idpenagihan) || idpenagihan <= 0) {
      throw new Error('ID surat tagihan untuk cetak tidak valid.')
    }
    return await apiFetchJson<SuratTagihanCetakResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'cetak')}?idpenagihan=${encodeURIComponent(String(idpenagihan))}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    )
  },

  cetakLaporan: async (
    params: SuratTagihanCetakLaporanParams,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanCetakLaporanResponse> =>
    await apiFetchJson<SuratTagihanCetakLaporanResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'cetak-laporan')}${buildQueryString(params)}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),

  statuses: async (options?: SuratTagihanOptions): Promise<SuratTagihanStatusesResponse> =>
    await apiFetchJson<SuratTagihanStatusesResponse>(
      joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'status'),
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),

  list: async (
    params?: SuratTagihanListParams,
    options?: SuratTagihanOptions,
  ): Promise<SuratTagihanListResponse> =>
    await apiFetchJson<SuratTagihanListResponse>(
      `${joinUrl(SURAT_TAGIHAN_API_BASE_URL, 'list')}${buildQueryString(params)}`,
      { method: 'GET', headers: withAuthHeaders(options?.auth), signal: options?.signal },
    ),
}
