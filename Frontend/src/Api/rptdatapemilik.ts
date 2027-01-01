import { apiV1Url } from './api'
import { apiFetchJson } from './http'

/** Parameter yang didukung GET /api/v1/report/datapemilik/. */
export interface RptDataPemilikParams {
  tahunbuat?: number
  jnskendid?: string
  roda?: number
  p_thn?: number
  p_bln?: number
  idkecamatan?: number
  idkelurahan?: number
  idkabkota?: number
  limit?: number
}

export interface RptDataPemilikItem {
  roda: number | null
  nopolisi: string | null
  namapemilik: string | null
  alamat: string | null
  tahunbuat: number | null
  nilaipajak: number | string | null
  nilaijual: number | string | null
  jenis: string | null
  merk: string | null
  tipe: string | null
  cylinder: number | null
  bbm: string | null
}

export interface RptDataPemilikResponse {
  status: string
  count: number
  data: RptDataPemilikItem[]
}

export interface RptDataPemilikRequestOptions {
  signal?: AbortSignal
}

const buildQuery = (params: RptDataPemilikParams) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })

  return query.toString()
}

export const getRptDataPemilik = async (
  params: RptDataPemilikParams = {},
  options?: RptDataPemilikRequestOptions,
): Promise<RptDataPemilikResponse> => {
  const query = buildQuery(params)
  const url = apiV1Url(`report/datapemilik/${query ? `?${query}` : ''}`)

  return await apiFetchJson<RptDataPemilikResponse>(url, {
    method: 'GET',
    signal: options?.signal,
  })
}

export const rptDataPemilikApi = {
  get: getRptDataPemilik,
}
