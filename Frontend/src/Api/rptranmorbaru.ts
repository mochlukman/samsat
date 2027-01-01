import { apiV1Url } from './api'
import { apiFetchJson } from './http'

/** Parameter query GET /api/v1/report/ranmorbaru/. */
export interface RptRanmorBaruParams {
  /** Tanggal pendaftaran berformat YYYY-MM-DD. */
  tgldaftar?: string
  jnskendid?: string
  roda?: number
  p_thn?: number
  p_bln?: number
  idkecamatan?: number
  idkelurahan?: number
  idkabkota?: number
  limit?: number
}

export interface RptRanmorBaruItem {
  roda: number | null
  nopolisi: string | null
  jnskendid: string | null
  groupjeniskend: string | null
  idkabkokta: number | null
  tnk: string | null
  namapemilik: string | null
  alamat: string | null
  nobpkb: string | null
  merk: string | null
  tahun: number | null
  tipe: string | null
  norangka: string | null
  nomesin: string | null
  warna: string | null
  sdstnk: string | null
  tglskp: string | null
  tgldaftar: string | null
}

export type RptRanmorBaruResponse = RptRanmorBaruItem[]

export interface RptRanmorBaruRequestOptions {
  signal?: AbortSignal
}

const buildQuery = (params: RptRanmorBaruParams) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })

  return query.toString()
}

export const getRptRanmorBaru = async (
  params: RptRanmorBaruParams = {},
  options?: RptRanmorBaruRequestOptions,
): Promise<RptRanmorBaruResponse> => {
  const query = buildQuery(params)
  const url = apiV1Url(`report/ranmorbaru/${query ? `?${query}` : ''}`)

  return await apiFetchJson<RptRanmorBaruResponse>(url, {
    method: 'GET',
    signal: options?.signal,
  })
}

export const rptRanmorBaruApi = {
  get: getRptRanmorBaru,
}
