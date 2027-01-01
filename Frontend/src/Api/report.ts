// src/Api/report.ts
import { API_V1_BASE_URL, apiV1Url } from './api'
import { buildAuthorizationHeaderValue } from './auth'
import { apiFetchJson, joinUrl } from './http'

type AppAuth = { token: string; tokenType?: string }

export type ReportParamValue = string | number | boolean | null | undefined
export type ReportParams = Record<string, ReportParamValue>

export interface ReportWP {
  idwp: number
  kodepolisi: string
  merk: string
  tipe: string
  namapemilik: string
  alamat: string
  created_at: string
}

export type ReportMasterWpParams = {
  idkabkota?: number
}

export type RekapPenerimaanParams = {
  p_idtahu?: string | null
  p_idpegawai?: string | number | null
  p_badan?: string | null
  p_pemda?: string | null
  p_alamat?: string | null
  p_telepon?: string | null
  p_kota?: string | null
  p_harini?: string | null
  p_cek?: string | null
  p_awal?: string | null
  p_akhir?: string | null
}

export type BukuWpReportParams = {
  p_np: string
  p_idbuat?: string | number | null
}

export type RealisasiPendapatanParams = {
  p_idtahu: string
  p_bln1: number
  p_bln2: number
  p_thn: number
  p_alamat: string
}

const buildQueryString = (params?: ReportParams) => {
  if (!params) return ''
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    query.set(key, String(value))
  })
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

const reportUrl = (path: string, params?: ReportParams) =>
  `${joinUrl(API_V1_BASE_URL, path)}${buildQueryString(params)}`

const withAuthHeaders = (auth: AppAuth) => ({
  Authorization: buildAuthorizationHeaderValue(auth),
})

const reportGet = async <T = unknown>(
  auth: AppAuth,
  path: string,
  params?: ReportParams,
  options?: { signal?: AbortSignal },
): Promise<T> =>
  await apiFetchJson<T>(reportUrl(path, params), {
    method: 'GET',
    headers: withAuthHeaders(auth),
    signal: options?.signal,
  })

export const reportApi = {
  get: reportGet,

  sampleMasterWp: async (
    auth: AppAuth,
    params?: ReportMasterWpParams,
    options?: { signal?: AbortSignal },
  ): Promise<ReportWP[]> => await reportGet<ReportWP[]>(auth, 'report/sample-laporan-masterwp', params, options),

  byIdwp: async (auth: AppAuth, idwp: number | string, options?: { signal?: AbortSignal }): Promise<ReportWP> =>
    await reportGet<ReportWP>(auth, `report/${idwp}`, undefined, options),

  akhirPajak: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/akhirpajak/', params, options),

  dataPemilik: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/datapemilik/', params, options),

  dataTunggakan: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/datatunggakan/', params, options),

  ranmorBaru: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/ranmorbaru/', params, options),

  mutasiKeluar: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/mutasikeluar/', params, options),

  mutasiMasuk: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/mutasimasuk/', params, options),

  dataBlokir: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/datablokir/', params, options),

  indukTeguran: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/indukteguran/', params, options),

  indukSemuaTunggakan: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/induksemuatunggakan/', params, options),

  setoranBpp: async <T = unknown>(auth: AppAuth, params?: ReportParams, options?: { signal?: AbortSignal }): Promise<T> =>
    await reportGet<T>(auth, 'report/setoranbpp/', params, options),

  rekapPenerimaan: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/', params as ReportParams | undefined, options),

  rekapPenerimaanHari: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/hari', params as ReportParams | undefined, options),

  rekapPenerimaanBulan: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/bulan', params as ReportParams | undefined, options),

  rekapPenerimaanFisik: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/fisik', params as ReportParams | undefined, options),

  rekapPenerimaanReg: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/reg', params as ReportParams | undefined, options),

  rekapPenerimaanBaru: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/baru', params as ReportParams | undefined, options),

  rekapPenerimaanSkpd: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/skpd', params as ReportParams | undefined, options),

  rekapPenerimaanTunggakan: async <T = unknown>(
    auth: AppAuth,
    params?: RekapPenerimaanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/tgk', params as ReportParams | undefined, options),

  bukuWajibPajak: async <T = unknown>(
    auth: AppAuth,
    params: BukuWpReportParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/rekappenerimaan/wjb-pajak', params as ReportParams, options),

  realisasiPendapatan: async <T = unknown>(
    auth: AppAuth,
    params: RealisasiPendapatanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/realisasipendapatan/', params as ReportParams, options),

  realisasiPendapatanWilayah: async <T = unknown>(
    auth: AppAuth,
    params: RealisasiPendapatanParams,
    options?: { signal?: AbortSignal },
  ): Promise<T> => await reportGet<T>(auth, 'report/realisasipendapatanwilayah/', params as ReportParams, options),
}

export const getReportUrl = (path: string, params?: ReportParams) => reportUrl(path, params)

// Backward-compatible exports used by older pages.
export const getReportMasterWp = async (params?: ReportMasterWpParams): Promise<ReportWP[]> =>
  await apiFetchJson<ReportWP[]>(reportUrl('report/sample-laporan-masterwp', params), { method: 'GET' })

export const getReportByIdwp = async (idwp: number): Promise<ReportWP> =>
  await apiFetchJson<ReportWP>(reportUrl(`report/${idwp}`), { method: 'GET' })

export const REPORT_API_BASE_URL = apiV1Url('report')
