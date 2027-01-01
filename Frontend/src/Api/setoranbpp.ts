import { apiV1Url } from './api'
import { apiFetchJson } from './http'

/** Parameter query yang didukung oleh GET /report/setoranbpp/. */
export interface SetoranBppParams {
  jenis?: string
  jenispenerimaan?: string
  stjnsd?: string
  tanggal?: string
  akhirskp?: string
  idbend?: number
  rincian?: boolean
  limit?: number
  offset?: number
}

/** Bentuk data laporan ketika rincian=false. */
export interface SetoranBppItem {
  tglbayar: string
  rekening: string
  nmjnspendapatan: string
  fisik: number
  penerimaan: number
  uptd: string
  target: number
}

export type SetoranBppResponse =
  | SetoranBppItem[]
  | { data: SetoranBppItem[] }
  | { items: SetoranBppItem[] }
  | { results: SetoranBppItem[] }

const buildSetoranBppQuery = (params: SetoranBppParams) => {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })

  return query.toString()
}

/**
 * Mengambil laporan setoran BPP.
 * `rincian` selalu dikirim dan secara default bernilai false.
 */
export const getSetoranBpp = async (
  params: SetoranBppParams = {},
): Promise<SetoranBppResponse> => {
  const query = buildSetoranBppQuery({ ...params, rincian: params.rincian ?? false })
  const url = apiV1Url(`/report/setoranbpp/?${query}`)

  return apiFetchJson<SetoranBppResponse>(url, { method: 'GET' })
}
