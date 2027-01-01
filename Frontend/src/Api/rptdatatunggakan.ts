import { apiV1Url } from './api'
import { apiFetchJson } from './http'

/** Parameter query GET /api/v1/report/datatunggakan/. */
export interface RptDataTunggakanParams {
  p_thn?: number
  p_bln?: number
  periode?: number
  akhirskp?: string
  jnskendid?: string
  roda?: number
  kodeplat?: string
  idmerk?: number
  idkabkota?: number
  idkecamatan?: number
  idkelurahan?: number
  rekap?: boolean
  limit?: number
}

export interface RptDataTunggakanItem {
  roda: number | null
  tahuntunggakan: number | null
  nopolisi: string | null
  jnskendid: string | null
  kelompokkendaraan: string | null
  groupjeniskend: string | null
  idkabkokta: number | null
  tnk: string | null
  namapemilik: string | null
  alamat: string | null
  nobpkb: string | null
  merk: string | null
  tipe: string | null
  tahun: number | null
  telepon: string | null
  notelppemilik: string | null
  norangka: string | null
  nomesin: string | null
  warna: string | null
  petugaspenagih: string | null
  pokokpkb: number | string | null
  dendapkb: number | string | null
  swdkljj: number | string | null
  sdstnk: string | null
  pajaksd: string | null
}

export interface RptDataTunggakanRekapItem {
  roda: number | null
  tnk: string | null
  tahuntunggakan: number | null
  kelompokkendaraan: string | null
  fisik: number
  dendapkb: number | string | null
  pokokpkb: number | string | null
  pkb: number | string | null
  swdkljj: number | string | null
}

export type RptDataTunggakanResponse =
  | RptDataTunggakanItem[]
  | RptDataTunggakanRekapItem[]

export interface RptDataTunggakanRequestOptions {
  signal?: AbortSignal
}

const buildQuery = (params: RptDataTunggakanParams) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })

  return query.toString()
}

export const getRptDataTunggakan = async (
  params: RptDataTunggakanParams = {},
  options?: RptDataTunggakanRequestOptions,
): Promise<RptDataTunggakanResponse> => {
  const query = buildQuery(params)
  const url = apiV1Url(`report/datatunggakan/${query ? `?${query}` : ''}`)

  return await apiFetchJson<RptDataTunggakanResponse>(url, {
    method: 'GET',
    signal: options?.signal,
  })
}

export const rptDataTunggakanApi = {
  get: getRptDataTunggakan,
}
