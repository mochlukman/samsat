import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** Response MasterHistoryResponse; tanggal YYYY-MM-DD dan timestamp berupa string ISO. */
export type MasterHistory = {
  idhistory: number
  idwp: number
  objekbadanno: string
  namabadan: string
  insidentil: string
  nopollama: string | null
  kdplat: string
  kdhist: string
  userupdhist: string | null
  dateupdhist: string | null
  idgroupusaha: string | null
  kodepolisi: string | null
  kodelokasi: string | null
  idbadan: number | null
  idklasifikasi: string | null
  idlokasi: string | null
  alamat: string | null
  idkabkokta: number | null
  idkecamatan: number | null
  idkelurahan: number | null
  idrw: number | null
  idrt: number | null
  telepon: string | null
  fax: string | null
  namapemilik: string | null
  idktp: number | null
  pekerjaan: string | null
  tgldaftar: string | null
  tglsah: string | null
  keteblokir: string | null
  tglhapus: string | null
  groupblokir: string | null
  lastskp: string | null
  jnskendid: string | null
  idmerk: number | null
  merk: string | null
  tipe: string | null
  tahunbuat: number | null
  kodebbm: string | null
  bbm: string | null
  cylinder: number | null
  norangka: string | null
  nomesin: string | null
  nobpkb: string | null
  kdmilik: string | null
  kdguna: string | null
  kendke: number | null
  warna: string | null
  nostnkb: string | null
  daftarstnk: string | null
  tglcetakstnk: string | null
  tglstnk: string | null
  sdstnk: string | null
  tglskp: string | null
  awalskp: string | null
  akhirskp: string | null
  tglmutasi: string | null
  tgljualbeli: string | null
  nodaftar: string | null
  nosah1: string | null
  tglsah1: string | null
  nosah2: string | null
  tglsah2: string | null
  nosah3: string | null
  tglsah3: string | null
  nosah4: string | null
  tglsah4: string | null
  laporjual: string | null
  nikpemilik: string | null
  notelppemilik: string | null
  putih: string | null
  status: string | null
  statint: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

type MasterHistoryRequiredFields =
  | 'idwp'
  | 'objekbadanno'
  | 'namabadan'
  | 'insidentil'
  | 'kdplat'
  | 'kdhist'

export type MasterHistoryCreateRequest = Pick<MasterHistory, MasterHistoryRequiredFields> &
  Partial<Omit<MasterHistory, MasterHistoryRequiredFields | 'idhistory' | 'created_at' | 'updated_at'>>

/** PUT menerima field opsional/nullable; created_by tidak termasuk schema update. */
export type MasterHistoryUpdateRequest = {
  [Key in keyof Omit<MasterHistoryCreateRequest, 'created_by'>]?: MasterHistoryCreateRequest[Key] | null
}

export type MasterHistoryListParams = {
  /** Ambil idhistory terbesar untuk setiap nomor polisi sebelum pagination. */
  latest_per_nopol?: boolean
  /** Default backend: 1; minimal 1. */
  page?: number
  /** Default backend: 20; rentang 1?200. */
  limit?: number
}

export type MasterHistoryRequestOptions = { signal?: AbortSignal }
export type MasterHistoryDeleteResponse = { message: string }

export const MASTERHISTORY_API_BASE_URL = apiV1Url('masterhistory')
const COLLECTION_URL = `${MASTERHISTORY_API_BASE_URL}/`

/** GET /masterhistory/ mengembalikan array, tanpa metadata total. */
export const listMasterHistory = async (
  params: MasterHistoryListParams = {},
  options?: MasterHistoryRequestOptions,
): Promise<MasterHistory[]> => {
  const query = new URLSearchParams()
  if (params.page !== undefined) query.set('page', String(params.page))
  if (params.limit !== undefined) query.set('limit', String(params.limit))
  if (params.latest_per_nopol !== undefined) query.set('latest_per_nopol', String(params.latest_per_nopol))
  const url = `${COLLECTION_URL}${query.size ? `?${query.toString()}` : ''}`
  return apiFetchJson<MasterHistory[]>(url, { method: 'GET', signal: options?.signal })
}

export const getMasterHistory = async (
  idhistory: number,
  options?: MasterHistoryRequestOptions,
): Promise<MasterHistory> =>
  apiFetchJson<MasterHistory>(joinUrl(COLLECTION_URL, String(idhistory)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterHistory = async (
  payload: MasterHistoryCreateRequest,
  options?: MasterHistoryRequestOptions,
): Promise<MasterHistory> =>
  apiFetchJson<MasterHistory>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterHistory = async (
  idhistory: number,
  payload: MasterHistoryUpdateRequest,
  options?: MasterHistoryRequestOptions,
): Promise<MasterHistory> =>
  apiFetchJson<MasterHistory>(joinUrl(COLLECTION_URL, String(idhistory)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterHistory = async (
  idhistory: number,
  options?: MasterHistoryRequestOptions,
): Promise<MasterHistoryDeleteResponse> =>
  apiFetchJson<MasterHistoryDeleteResponse>(joinUrl(COLLECTION_URL, String(idhistory)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterHistoryApi = {
  page: async (
    params: {
      page: number
      limit: number
      search?: string
      search_field?: string
      match_exact?: boolean
      sort_by?: string
      sort_direction?: 'asc' | 'desc'
      nopol?: string
      latest_per_nopol?: boolean
      include_total?: boolean
      count_only?: boolean
    },
    options?: MasterHistoryRequestOptions,
  ): Promise<{ items: Array<MasterHistory & { nmhist?: string | null }>; total: number | null; page: number; limit: number; has_more?: boolean }> => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) query.set(key, String(value))
    })
    return apiFetchJson(`${COLLECTION_URL}data/page?${query}`, { signal: options?.signal })
  },
  list: listMasterHistory,
  getById: getMasterHistory,
  create: createMasterHistory,
  update: updateMasterHistory,
  remove: deleteMasterHistory,
}
