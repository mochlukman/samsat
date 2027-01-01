import { apiV1Url } from './api'
import { apiFetchJson } from './http'

type Vehicle = { idwp: number; nopol: string; pemilik: string; wilayah: string }
export type Candidate = Vehicle & { jenis: string }
export type Outgoing = Vehicle & { idpengajuan: number; diajukan: string }
export type Queue = { wilayah: string; create: boolean; delete: boolean; items: Outgoing[] }
export type VehicleReview = Candidate & {
  nopollama: string
  namapemilik: string | null
  alamat: string | null
  nmkelurahan: string | null
  nmkecamatan: string
  tglmutasi: string | null
  kdplat: string
  jnskendid: string
  jnskend: string | null
  cylinder: number | null
  tahunbuat: number | null
  warna: string | null
  kendke: number | null
  guna: string | null
  tipe: string
  tarif: string | null
  merk: string | null
  bbm: string | null
}

const base = apiV1Url('pengajuan')
export const pengajuan = {
  queue: (signal?: AbortSignal) => apiFetchJson<Queue>(base + '/', { signal }),
  search: (params: URLSearchParams) => apiFetchJson<Candidate[]>(base + '/kendaraan?' + params),
  review: (idwp: number) => apiFetchJson<VehicleReview>(base + '/kendaraan/' + idwp),
  submit: ({ idwp, nopol }: VehicleReview) =>
    apiFetchJson<{ idpengajuan: number }>(base + '/kendaraan/' + idwp, {
      method: 'POST',
      body: JSON.stringify({ nopol }),
    }),
  cancel: (id: number) => apiFetchJson<{ idpengajuan: number }>(base + '/' + id, { method: 'DELETE' }),
}
