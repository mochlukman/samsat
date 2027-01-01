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
  kelurahan?: string | null
  kecamatan?: string | null
  kabupaten_kota?: string | null
  namapemilik?: string | null
  tgldaftar?: string | null
  tglstnk?: string | null
  sdstnk?: string | null
  tgljualbeli?: string | null
  nodaftar?: string | null
  idktp?: number | null
  nikpemilik?: string | null
  notelppemilik?: string | null
  idmerk?: number | null
  idmerek?: number | null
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
  kdmilik?: string | null
  milik?: string | null
  status?: string | null
  statint?: string | null
  idkabkokta?: number | null
  idkecamatan?: number | null
  idkelurahan?: number | null
  idjnsd?: string | number | null
  modelid?: string | null
}

type SimeriPendaftaranResponse = {
  status_code?: number
  data?: SimeriPendaftaranItem[] | SimeriPendaftaranItem
  detail?: string
}

const asString = (value: string | null | undefined) => (typeof value === 'string' ? value : '')
const asNumber = (value: number | null | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const asNullableNumber = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value !== 0 ? value : null

const mapToDraft = (item: SimeriPendaftaranItem): MasterWpDraft | null => {
  const rawObjek = asString(item.objekbadanno)
  const rawNopol = parseNopol(rawObjek) ? rawObjek : `${asString(item.kodepolisi)}${rawObjek}${asString(item.kodelokasi)}`
  const parsed = parseNopol(rawNopol)
  if (!parsed) return null

  const idmerkVal = asNullableNumber(item.idmerk ?? item.idmerek)

  return {
    kodepolisi: parsed.kodepolisi,
    objekbadanno: parsed.objekbadanno,
    kodelokasi: parsed.kodelokasi,

    namabadan: asString(item.namabadan),
    namapemilik: asString(item.namapemilik) || asString(item.namabadan),
    alamat: asString(item.alamat),
    telepon: '',
    fax: '',
    tgldaftar: asString(item.tgldaftar),
    tgljualbeli: asString(item.tgljualbeli),

    idkabkokta: asNullableNumber(item.idkabkokta),
    idkecamatan: asNullableNumber(item.idkecamatan),
    idkelurahan: asNullableNumber(item.idkelurahan),
    nmkabkota: asString(item.kabupaten_kota),
    nmkecamatan: asString(item.kecamatan),
    nmkelurahan: asString(item.kelurahan),
    idktp: asNullableNumber(item.idktp),

    insidentil: asString(item.insidentil) || '0',
    nopollama: asString(item.nopollama) || '0',
    kdplat: asString(item.kdplat) || '',

    nodaftar: asString(item.nodaftar),
    nikpemilik: asString(item.nikpemilik),
    notelppemilik: asString(item.notelppemilik),
    idmerk: idmerkVal,
    idmerek: idmerkVal,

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
    sdstnk: asString(item.sdstnk) || asString(item.tglstnk),
    tglstnk: asString(item.tglstnk),
    tglcetakstnk: asString(item.tglcetakstnk),

    jnskendid: asString(item.jnskendid),
    kdguna: asString(item.kdguna),
    kdmilik: asString(item.kdmilik),
    modelid: asString(item.modelid),
    idjnsd: item.idjnsd === null || item.idjnsd === undefined ? null : String(item.idjnsd),
    status: asString(item.status),
    statint: asString(item.statint),
  }
}

const BASE_URL = apiV1Url('simeri/pendaftaran')

const isMissingSimeriData = (message: string) =>
  message.toUpperCase().replace(/\s+/g, ' ').includes('DATA TIDAK DITEMUKAN DALAM DATABASE')

const getAuthToken = (): string => {
  return sessionStorage.getItem('samsat-access-token') || ''
}

export const simeriPendaftaranApi = {
  getByObjekbadanno: async (objekbadanno: string, options?: { signal?: AbortSignal }): Promise<MasterWpDraft | null> => {
    const parsed = parseNopol(objekbadanno)
    if (!parsed) return null
    const query = `${parsed.kodepolisi} ${parsed.objekbadanno} ${parsed.kodelokasi}`
    const url = `${BASE_URL}?objekbadanno=${encodeURIComponent(query)}`
    const token = getAuthToken()
    try {
      const response = await apiFetchJson<SimeriPendaftaranResponse>(url, {
        signal: options?.signal,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      // Check if response status code is not 200
      if (response.status_code && response.status_code !== 200) {
        if ([400, 404].includes(response.status_code) && isMissingSimeriData(response.detail ?? '')) return null
        throw new Error(response.detail || 'Gagal mengambil data SIM-ERI.')
      }

      const items = Array.isArray(response.data) ? response.data : response.data ? [response.data] : []
      for (const item of items) {
        const draft = mapToDraft(item)
        if (draft && `${draft.kodepolisi}${draft.objekbadanno}${draft.kodelokasi}` === query.replace(/\s+/g, '')) return draft
      }
      return null
    } catch (error) {
      if (error instanceof Error && [400, 404].includes((error as ApiError).status ?? 0) && isMissingSimeriData(error.message)) return null
      // Extract detail message from error response
      if (error instanceof Error && (error as ApiError).body) {
        const errorBody = (error as ApiError).body as Record<string, unknown>
        if (typeof errorBody.detail === 'string') {
          if ([400, 404].includes((error as ApiError).status ?? 0) && isMissingSimeriData(errorBody.detail)) return null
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


