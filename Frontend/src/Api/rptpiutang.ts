import { apiV1Url } from './api'
import { apiFetchJson } from './http'

export interface RptPiutangParams {
  tanggal: string
  jenis: 'rekapitulasi' | 'rincian'
  kendaraan: 'semua' | 'umum_pribadi' | 'mobil_bus' | 'mobil_beban' | 'sepeda_motor' | 'alat_berat'
  idkabkota?: number
}

export interface RptPiutangItem {
  Kota: string
  JenisKendaraan: string
  ObyekBadanNo: string
  Umur: number
  Pokok: number
  Th1: number
  Th2: number
  Th5: number
  Th6: number
  PiutangID: number
  Jenis: string | null
  IdKabKota: number | null
}

export const rptPiutangApi = {
  get: async (params: RptPiutangParams): Promise<RptPiutangItem[]> => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) query.set(key, String(value))
    })
    return apiFetchJson<RptPiutangItem[]>(apiV1Url(`report/piutang/?${query}`))
  },
}
