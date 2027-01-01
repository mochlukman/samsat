import { apiV1Url } from './api'
import { apiFetchJson } from './http'

/** Parameter query GET /api/v1/report/mutasikeluar/. */
export interface RptMutasiKeluarParams {
  periode?: number
  jnskendid?: string
  roda?: number
  p_thn?: number
  p_bln?: number
  idkecamatan?: number
  idkelurahan?: number
  idkabkota?: number
  limit?: number
}

export interface RptMutasiKeluarItem {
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
  tanggalmasuk: string | null
  nopollama: string | null
}

export type RptMutasiKeluarResponse = RptMutasiKeluarItem[]

export interface RptMutasiKeluarRequestOptions {
  signal?: AbortSignal
}

const buildQuery = (params: RptMutasiKeluarParams) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })

  return query.toString()
}

export const getRptMutasiKeluar = async (
  params: RptMutasiKeluarParams = {},
  options?: RptMutasiKeluarRequestOptions,
): Promise<RptMutasiKeluarResponse> => {
  const query = buildQuery(params)
  const url = apiV1Url(`report/mutasikeluar/${query ? `?${query}` : ''}`)

  return await apiFetchJson<RptMutasiKeluarResponse>(url, {
    method: 'GET',
    signal: options?.signal,
  })
}

export const rptMutasiKeluarApi = {
  get: getRptMutasiKeluar,
}
