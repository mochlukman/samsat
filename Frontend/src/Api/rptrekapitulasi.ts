import { apiV1Url } from './api'
import { apiFetchJson } from './http'

export interface RptRekapitulasiParams {
  bulan: number
  tahun: number
  hanya_bernilai?: boolean
  idpegawai?: number
}

export interface RptRekapitulasiItem {
  idupt: number
  wilayah: string
  idjnsd: number
  rekening: string
  jenis_pendapatan: string
  penetapan: number | string
  penerimaan: number | string
  tunggakan: number | string
}

const buildQuery = (params: RptRekapitulasiParams) => {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })
  return query.toString()
}

export const getRptRekapitulasi = async (
  params: RptRekapitulasiParams,
  options?: { signal?: AbortSignal },
): Promise<RptRekapitulasiItem[]> =>
  await apiFetchJson<RptRekapitulasiItem[]>(
    apiV1Url(`report/rekapitulasi/?${buildQuery(params)}`),
    { method: 'GET', signal: options?.signal },
  )

export const rptRekapitulasiApi = { get: getRptRekapitulasi }
