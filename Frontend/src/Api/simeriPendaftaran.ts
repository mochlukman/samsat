import { apiFetchJson, type ApiError } from './http'
import { apiV1Url } from './api'
import type { MasterWpDraft } from './masterwpDummy'
import { parseNopol } from './masterwpDummy'

type SimeriPendaftaranItem = {
  objekbadanno?: string | null
  namabadan?: string | null
  insidentil?: string | null
  nopollama?: string | null
  kdplat?: string | null
  kodepolisi?: string | null
  kodelokasi?: string | null
  alamat?: string | null
  kabupaten_kota?: string | null
  namapemilik?: string | null
  tgldaftar?: string | null
  tglstnk?: string | null
  tgljualbeli?: string | null
  nodaftar?: string | null
  idktp?: number | null
  nikpemilik?: string | null
  notelppemilik?: string | null
  merk?: string | null
  tipe?: string | null
  tahunbuat?: number | null
  kodebbm?: string | null
  bbm?: string | null
  cylinder?: number | null
  norangka?: string | null
  nomesin?: string | null
  nobpkb?: string | null
  warna?: string | null
  nostnkb?: string | null
  daftarstnk?: string | null
  tglcetakstnk?: string | null
  jnskendid?: string | null
  kdguna?: string | null
  status?: string | null
  statint?: string | null
  idkabkokta?: number | null
  idkecamatan?: number | null
  idkelurahan?: number | null
}

type SimeriPendaftaranResponse = {
  status_code?: number
  data?: SimeriPendaftaranItem[]
}

const asString = (value: string | null | undefined) => (typeof value === 'string' ? value : '')
const asNumber = (value: number | null | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const asNullableNumber = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value !== 0 ? value : null

const mapToDraft = (item: SimeriPendaftaranItem): MasterWpDraft | null => {
  const rawNopol = asString(item.objekbadanno) || `${asString(item.kodepolisi)}${asString(item.kodelokasi)}`
  const parsed = parseNopol(rawNopol)
  if (!parsed) return null

  return {
    kodepolisi: parsed.kodepolisi,
    objekbadanno: parsed.objekbadanno,
    kodelokasi: parsed.kodelokasi,

    namabadan: asString(item.namabadan),
    namapemilik: asString(item.namapemilik),
    alamat: asString(item.alamat),
    telepon: '',
    fax: '',
    tgldaftar: asString(item.tgldaftar),
    tgljualbeli: asString(item.tgljualbeli),

    idkabkokta: asNullableNumber(item.idkabkokta),
    idkecamatan: asNullableNumber(item.idkecamatan),
    idkelurahan: asNullableNumber(item.idkelurahan),
    nmkabkota: asString(item.kabupaten_kota),
    idktp: asNullableNumber(item.idktp),

    insidentil: asString(item.insidentil) || '0',
    nopollama: asString(item.nopollama) || '0',
    kdplat: asString(item.kdplat) || '',

    nodaftar: asString(item.nodaftar),
    nikpemilik: asString(item.nikpemilik),
    notelppemilik: asString(item.notelppemilik),

    merk: asString(item.merk),
    tipe: asString(item.tipe),
    tahunbuat: asNumber(item.tahunbuat),
    kodebbm: asString(item.kodebbm),
    bbm: asString(item.bbm),
    cylinder: asNumber(item.cylinder),
    norangka: asString(item.norangka),
    nomesin: asString(item.nomesin),
    nobpkb: asString(item.nobpkb),
    warna: asString(item.warna),

    nostnkb: asString(item.nostnkb),
    daftarstnk: asString(item.daftarstnk),
    sdstnk: asString(item.tglstnk),
    tglcetakstnk: asString(item.tglcetakstnk),

    jnskendid: asString(item.jnskendid),
    kdguna: asString(item.kdguna),
    status: asString(item.status),
    statint: asString(item.statint),
  }
}

const BASE_URL = apiV1Url('simeri/pendaftaran')

const getAuthToken = (): string => {
  // Get token from localStorage or session storage
  return localStorage.getItem('samsat-access-token') || sessionStorage.getItem('samsat-access-token') || ''
}

export const simeriPendaftaranApi = {
  getByObjekbadanno: async (objekbadanno: string): Promise<MasterWpDraft | null> => {
    const url = `${BASE_URL}?objekbadanno=${encodeURIComponent(objekbadanno)}`
    const token = getAuthToken()
    try {
      const response = await apiFetchJson<SimeriPendaftaranResponse>(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      // Check if response status code is not 200
      if (response.status_code && response.status_code !== 200) {
        throw new Error((response as any).detail || 'Request failed')
      }

      const first = response.data?.[0]
      if (!first) return null
      return mapToDraft(first)
    } catch (error) {
      // Extract detail message from error response
      if (error instanceof Error && (error as ApiError).body) {
        const errorBody = (error as ApiError).body as Record<string, unknown>
        if (typeof errorBody.detail === 'string') {
          const detailError = new Error(errorBody.detail) as ApiError
          detailError.status = (error as ApiError).status
          detailError.body = errorBody
          throw detailError
        }
      }
      throw error
    }
  },
}

