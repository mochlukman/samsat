import { apiV1Url } from './api'
import { apiFetchJson } from './http'

export type Skp = {
  idkohir: number
  nokohir: string
  nopol: string
  pemilik: string
  alamat: string
  awal: string
  akhir: string
  penetapan: string
  tempo: string
  status: string
  jumlah: number
  unpaid: boolean
  nonaktif: boolean
  pokok: number
  denda: number
  dibayar: number
  bayar: string | null
}
export type Surat = {
  idsurat?: number
  jenis: 'P' | 'T'
  nourut: number
  tanggal: string
  nomor: string
}
export type Pegawai = { idpegawai: number; nama: string; nip: string; jabatan: string }
export type Detail = {
  skp: Skp
  surat: Surat[]
  create: boolean
  edit: boolean
  delete: boolean
  canPrint: boolean
}

const base = apiV1Url('transaksi-penagihan')
export const penagihan = {
  list: (query: URLSearchParams, signal: AbortSignal) =>
    apiFetchJson<{ items: Skp[]; total: number; canPrint: boolean }>(`${base}/?${query}`, { signal }),
  detail: (key: number) => apiFetchJson<Detail>(`${base}/${key}`),
  employees: (signal: AbortSignal) => apiFetchJson<Pegawai[]>(base + '/pegawai', { signal }),
  report: (month: string) => apiFetchJson<(Surat & Skp)[]>(base + '/laporan?month=' + month + '-01'),
  save: (key: number, letter: Surat, remove: boolean) =>
    apiFetchJson<{ idsurat: number }>(`${base}/${key}/surat${letter.idsurat ? '/' + letter.idsurat : ''}`, {
      method: remove ? 'DELETE' : letter.idsurat ? 'PUT' : 'POST',
      body: remove ? undefined : JSON.stringify(letter),
    }),
}
