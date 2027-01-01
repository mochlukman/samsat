import { apiFetchJson, joinUrl } from './http'
import { apiV1Url } from './api'
import { buildAuthorizationHeaderValue } from './auth'

export type MasterWp = {
  idwp?: number | string
  objekbadanno: string
  namabadan: string
  insidentil: string
  nopollama: string | null
  kdplat: string
  idgroupusaha: string
  kodepolisi: string
  kodelokasi: string
  idbadan: number | null
  idklasifikasi: string
  idlokasi: string
  alamat: string
  idjnsd?: string | null
  modelid?: string | null
  idkabkokta: number | null
  idkecamatan: number | null
  idkelurahan: number | null
  idrw: number | null
  idrt: number | null
  telepon: string
  fax: string
  namapemilik: string
  idktp: number | null
  pekerjaan: string
  tgldaftar: string | null
  tglsah: string | null
  keteblokir: string
  tglhapus: string | null
  tglblokir?: string | null
  stblokir?: number | string | null
  groupblokir: string
  lastskp: string
  jnskendid: string
  idmerk: number | null
  merk: string
  tipe: string
  tahunbuat: number
  kodebbm: string
  bbm: string
  cylinder: number
  norangka: string
  nomesin: string
  nobpkb: string
  kdmilik: string | null
  kdguna: string
  kendke: number
  warna: string
  nostnkb: string
  daftarstnk: string
  tglcetakstnk: string | null
  tglstnk: string | null
  sdstnk: string | null
  tglskp: string | null
  awalskp: string | null
  akhirskp: string | null
  tglmutasi: string | null
  tgljualbeli: string | null
  nodaftar: string
  nosah1: string
  tglsah1: string | null
  nosah2: string
  tglsah2: string | null
  nosah3: string
  tglsah3: string | null
  nosah4: string
  tglsah4: string | null
  laporjual: string | null
  nikpemilik: string
  notelppemilik: string
  putih: string
  status: string
  statint: string
  tglvaliduptin?: string | null
  validinbyupt?: string | null
  tglvalidpolin?: string | null
  validinbypol?: string | null
  tglvaliduptout?: string | null
  validoutbyupt?: string | null
  tglvalidpolout?: string | null
  validoutbypol?: string | null
  created_at?: string
  created_by: string
  updated_at?: string
  updated_by: string

  nmkabkota?: string | null
  nmkecamatan?: string | null
  nmkelurahan?: string | null
  nik?: string | null
}

type MaybeWrappedList<T> =
  | T[]
  | { data: T[] }
  | { results: T[] }
  | { items: T[] }
  | { data: T[]; page?: number; limit?: number; total?: number }
type MaybeWrappedItem<T> = T | { data: T } | { result: T }
type MasterWpLookupResponse = MaybeWrappedList<MasterWp> | MaybeWrappedItem<MasterWp>

export type MasterWpAuth = { token: string; tokenType?: string }

export type MasterWpListParams = {
  nopollama?: string
  namabadan?: string
  namapemilik?: string
  nikpemilik?: string
  alamat?: string
  kelurahan?: string
  kecamatan?: string
  nmkabkota?: string
  kodepolisi?: string
  objekbadanno?: string
  kodelokasi?: string
  nostnkb?: string
  nobpkb?: string
  tgldaftar?: string
  tgljualbeli?: string
  norangka?: string
  nomesin?: string
  warna?: string
  is_match?: boolean
  is_local?: boolean
  stblokir?: boolean | number | string
  // Backward alias (deprecated): keep for compatibility if still used somewhere
  pstblokir?: boolean | number | string
  is_mutasi_keluar?: boolean
  is_mutasi_masuk?: boolean
  groupblokir?: string
  ordering?: string
  page?: number
  limit?: number
}

export type MasterWpListResult = {
  // Preferred shape (new API response)
  data: MasterWp[]
  page: number | null
  limit: number | null
  total: number | null
  // Backward-compatible aliases for existing callers
  items: MasterWp[]
  count: number | null
}

export type MasterWpTotalObjekPajakResponse = { total_objek_pajak: number }
export type MasterWpTransparansiTotalParams = { idprovinsi?: number }

const unwrapList = <T,>(payload: MaybeWrappedList<T>): T[] => {
  if (Array.isArray(payload)) return payload
  if (typeof payload === 'object' && payload !== null && 'value' in payload && Array.isArray((payload as { value: T[] }).value)) {
    return (payload as { value: T[] }).value
  }
  if ('data' in payload && Array.isArray(payload.data)) return payload.data
  if ('results' in payload && Array.isArray(payload.results)) return payload.results
  if ('items' in payload && Array.isArray(payload.items)) return payload.items
  return []
}

const unwrapItem = <T,>(payload: MaybeWrappedItem<T>): T => {
  if (typeof payload === 'object' && payload !== null) {
    if ('data' in payload) return (payload as { data: T }).data
    if ('result' in payload) return (payload as { result: T }).result
  }
  return payload as T
}

const BASE_URL = `${apiV1Url('masterwp')}/`

export async function getTotalObjekPajakTransparansi(
  params?: MasterWpTransparansiTotalParams,
  options?: { signal?: AbortSignal },
): Promise<MasterWpTotalObjekPajakResponse> {
  const query = new URLSearchParams()
  if (typeof params?.idprovinsi === 'number' && Number.isFinite(params.idprovinsi)) query.set('idprovinsi', String(params.idprovinsi))
  const url = joinUrl(BASE_URL, `transparansi/total${query.size ? `?${query.toString()}` : ''}`)
  return await apiFetchJson<MasterWpTotalObjekPajakResponse>(url, { signal: options?.signal })
}

const withAuthHeaders = (auth?: MasterWpAuth) =>
  auth ? { Authorization: buildAuthorizationHeaderValue(auth) } : undefined

const buildListUrl = (params?: MasterWpListParams) => {
  if (!params) return BASE_URL
  const query = new URLSearchParams()

  const assignString = (key: string, value: string | undefined) => {
    if (typeof value !== 'string') return
    const trimmed = value.trim()
    if (!trimmed) return
    query.set(key, trimmed)
  }

  const assignBool = (key: string, value: boolean | undefined) => {
    if (typeof value !== 'boolean') return
    query.set(key, value ? 'true' : 'false')
  }

  const assignNumber = (key: string, value: number | undefined) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return
    query.set(key, String(value))
  }

  assignString('kodepolisi', params.kodepolisi)
  assignString('objekbadanno', params.objekbadanno)
  assignString('kodelokasi', params.kodelokasi)
  assignString('nopollama', params.nopollama)
  assignString('namabadan', params.namabadan)
  assignString('nikpemilik', params.nikpemilik)
  assignString('alamat', params.alamat)
  assignString('kelurahan', params.kelurahan)
  assignString('kecamatan', params.kecamatan)
  assignString('nmkabkota', params.nmkabkota)
  assignString('nostnkb', params.nostnkb)
  assignString('nobpkb', params.nobpkb)
  assignString('tgldaftar', params.tgldaftar)
  assignString('tgljualbeli', params.tgljualbeli)
  assignString('norangka', params.norangka)
  assignString('nomesin', params.nomesin)
  assignString('warna', params.warna)
  assignString('ordering', params.ordering)

  // Default query params expected by the backend.
  query.set('is_match', (params.is_match ?? false) ? 'true' : 'false')
  query.set('is_local', (params.is_local ?? false) ? 'true' : 'false')
  query.set('is_mutasi_keluar', (params.is_mutasi_keluar ?? false) ? 'true' : 'false')
  query.set('is_mutasi_masuk', (params.is_mutasi_masuk ?? false) ? 'true' : 'false')

  const page = typeof params.page === 'number' && Number.isFinite(params.page) && params.page > 0 ? Math.floor(params.page) : 1
  const limit = typeof params.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0 ? Math.floor(params.limit) : 20
  query.set('page', String(page))
  query.set('limit', String(limit))

  assignBool('is_match', params.is_match)
  assignBool('is_local', params.is_local)
  const stblokirValue = params.stblokir ?? params.pstblokir
  if (typeof stblokirValue === 'boolean') {
    query.set('stblokir', stblokirValue ? '1' : '0')
  } else if (typeof stblokirValue === 'number' && Number.isFinite(stblokirValue)) {
    query.set('stblokir', String(stblokirValue))
  } else if (typeof stblokirValue === 'string' && stblokirValue.trim() !== '') {
    query.set('stblokir', stblokirValue.trim())
  }
  assignBool('is_mutasi_keluar', params.is_mutasi_keluar)
  assignBool('is_mutasi_masuk', params.is_mutasi_masuk)
  assignString('groupblokir', params.groupblokir)
  assignNumber('page', params.page)
  assignNumber('limit', params.limit)

  const serialized = query.toString()
  return serialized ? `${BASE_URL}?${serialized}` : BASE_URL
}

const buildPublicLookupUrl = (
  objekbadanno: string,
  options?: { is_match?: boolean; page?: number; limit?: number },
) => {
  const query = new URLSearchParams()
  const trimmed = objekbadanno.trim()
  if (trimmed) query.set('objekbadanno', trimmed)
  query.set('is_match', (options?.is_match ?? false) ? 'true' : 'false')

  const page = typeof options?.page === 'number' && Number.isFinite(options.page) && options.page > 0 ? Math.floor(options.page) : 1
  const limit =
    typeof options?.limit === 'number' && Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : 20
  query.set('page', String(page))
  query.set('limit', String(limit))

  return joinUrl(BASE_URL, `public?${query.toString()}`)
}

type MasterWpMutasiParams = {
  objekbadanno?: string
  page?: number
  limit?: number
}

type MasterWpMutasiResult = { items: MasterWp[]; count: number | null }
type MasterWpMutasiResponse = MaybeWrappedList<MasterWp> | { data: MaybeWrappedList<MasterWp> } | unknown

const buildMutasiUrl = (path: string, params?: MasterWpMutasiParams) => {
  const query = new URLSearchParams()
  if (typeof params?.objekbadanno === 'string' && params.objekbadanno.trim() !== '') {
    query.set('objekbadanno', params.objekbadanno.trim())
  }
  const page = typeof params?.page === 'number' && Number.isFinite(params.page) && params.page > 0 ? Math.floor(params.page) : undefined
  const limit = typeof params?.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0 ? Math.floor(params.limit) : undefined
  if (typeof page === 'number') query.set('page', String(page))
  if (typeof limit === 'number') query.set('limit', String(limit))

  return joinUrl(BASE_URL, `${path}${query.size ? `?${query.toString()}` : ''}`)
}

const readListCount = (payload: unknown): number | null => {
  if (typeof payload !== 'object' || payload === null) return null
  const raw = payload as Record<string, unknown>
  const candidates = [raw.Count, raw.count, raw.total, raw.Total]
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

const readListPage = (payload: unknown): number | null => {
  if (typeof payload !== 'object' || payload === null) return null
  const raw = payload as Record<string, unknown>
  const candidates = [raw.page, raw.Page]
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

const readListLimit = (payload: unknown): number | null => {
  if (typeof payload !== 'object' || payload === null) return null
  const raw = payload as Record<string, unknown>
  const candidates = [raw.limit, raw.Limit]
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

const asNullableString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.trim() === '' ? null : value
  return String(value)
}

const asNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0 ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '' || trimmed === '0') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) && parsed !== 0 ? parsed : null
  }
  return null
}

const normalizeMasterWp = (item: MasterWp): MasterWp => {
  const raw = item as unknown as Record<string, unknown>

  return {
    ...item,
    idbadan: asNullableNumber(raw.idbadan),
    idkabkokta: asNullableNumber(raw.idkabkokta ?? raw.idkabkota),
    idkecamatan: asNullableNumber(raw.idkecamatan),
    idkelurahan: asNullableNumber(raw.idkelurahan),
    idrw: asNullableNumber(raw.idrw),
    idrt: asNullableNumber(raw.idrt),
    idktp: asNullableNumber(raw.idktp),
    idmerk: asNullableNumber(raw.idmerk),
    idjnsd: asNullableString(raw.idjnsd),
    modelid: asNullableString(raw.modelid),
    kdmilik: asNullableString(raw.kdmilik),
    tgldaftar: asNullableString(raw.tgldaftar),
    tglsah: asNullableString(raw.tglsah),
    tglhapus: asNullableString(raw.tglhapus),
    tglblokir: asNullableString(raw.tglblokir ?? raw.tglhapus),
    tglcetakstnk: asNullableString(raw.tglcetakstnk),
    tglstnk: asNullableString(raw.tglstnk),
    sdstnk: asNullableString(raw.sdstnk),
    tglskp: asNullableString(raw.tglskp),
    awalskp: asNullableString(raw.awalskp),
    akhirskp: asNullableString(raw.akhirskp),
    tglmutasi: asNullableString(raw.tglmutasi),
    tgljualbeli: asNullableString(raw.tgljualbeli),
    tglsah1: asNullableString(raw.tglsah1),
    tglsah2: asNullableString(raw.tglsah2),
    tglsah3: asNullableString(raw.tglsah3),
    tglsah4: asNullableString(raw.tglsah4),
    laporjual: asNullableString(raw.laporjual),
  }
}

const normalizeMasterWpPayload = (payload: Omit<MasterWp, 'idwp'>): Record<string, unknown> => {
  const raw = payload as unknown as Record<string, unknown>

  const normalized: Record<string, unknown> = {
    ...payload,
    idbadan: asNullableNumber(raw.idbadan),
    idjnsd: asNullableString(raw.idjnsd),
    modelid: asNullableString(raw.modelid),
    idkabkokta: asNullableNumber(raw.idkabkokta),
    idkecamatan: asNullableNumber(raw.idkecamatan),
    idkelurahan: asNullableNumber(raw.idkelurahan),
    idrw: asNullableNumber(raw.idrw),
    idrt: asNullableNumber(raw.idrt),
    idktp: asNullableNumber(raw.idktp),
    idmerk: asNullableNumber(raw.idmerk),
    kdmilik: asNullableString(raw.kdmilik),
    tgldaftar: asNullableString(raw.tgldaftar),
    tglsah: asNullableString(raw.tglsah),
    tglhapus: asNullableString(raw.tglhapus),
    tglblokir: asNullableString(raw.tglblokir ?? raw.tglhapus),
    tglcetakstnk: asNullableString(raw.tglcetakstnk),
    tglstnk: asNullableString(raw.tglstnk),
    sdstnk: asNullableString(raw.sdstnk),
    tglskp: asNullableString(raw.tglskp),
    awalskp: asNullableString(raw.awalskp),
    akhirskp: asNullableString(raw.akhirskp),
    tglmutasi: asNullableString(raw.tglmutasi),
    tgljualbeli: asNullableString(raw.tgljualbeli),
    tglsah1: asNullableString(raw.tglsah1),
    tglsah2: asNullableString(raw.tglsah2),
    tglsah3: asNullableString(raw.tglsah3),
    tglsah4: asNullableString(raw.tglsah4),
    laporjual: asNullableString(raw.laporjual),
    stblokir: asNullableString(raw.stblokir),
    tglvaliduptin: asNullableString(raw.tglvaliduptin),
    validinbyupt: asNullableString(raw.validinbyupt),
    tglvalidpolin: asNullableString(raw.tglvalidpolin),
    validinbypol: asNullableString(raw.validinbypol),
    tglvaliduptout: asNullableString(raw.tglvaliduptout),
    validoutbyupt: asNullableString(raw.validoutbyupt),
    tglvalidpolout: asNullableString(raw.tglvalidpolout),
    validoutbypol: asNullableString(raw.validoutbypol),
  }

  for (const key of ['idgroupusaha', 'idklasifikasi', 'idlokasi']) {
    const value = normalized[key]
    if (typeof value === 'string' && value.trim() === '') delete normalized[key]
  }

  return normalized
}

export const masterWpApi = {
  list: listMasterWp,
  transparansiTotal: getTotalObjekPajakTransparansi,
  getMutasiById: async (idwp: number | string): Promise<MasterWp> => {
    const response = await apiFetchJson<MaybeWrappedItem<MasterWp>>(joinUrl(BASE_URL, `mutasi/${idwp}/`))
    return normalizeMasterWp(unwrapItem(response))
  },
  updateRaw: async (
    idwp: number | string,
    payload: Record<string, unknown>,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<unknown> => {
    const response = await apiFetchJson<unknown>(joinUrl(BASE_URL, `${idwp}/`), {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
    return response
  },
  updateMutasiRaw: async (
    idwp: number | string,
    payload: Record<string, unknown>,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<unknown> => {
    const response = await apiFetchJson<unknown>(joinUrl(BASE_URL, `mutasi/${idwp}/`), {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
    return response
  },
  mutasiMasuk: async (
    params?: MasterWpMutasiParams,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<MasterWpMutasiResult> => {
    const url = buildMutasiUrl('mutasimasuk', params)
    const response = await apiFetchJson<MasterWpMutasiResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
    const unwrapped = typeof response === 'object' && response !== null && 'data' in response ? (response as { data: unknown }).data : response
    const items = unwrapList(unwrapped as MaybeWrappedList<MasterWp>).map(normalizeMasterWp)
    const count = readListCount(response)
    return { items, count }
  },
  mutasiMasukValidasi: async (
    payload: Record<string, unknown>,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal; method?: 'POST' | 'PUT' | 'PATCH' },
  ): Promise<unknown> => {
    const url = joinUrl(BASE_URL, 'mutasimasuk/validasi')
    return await apiFetchJson<unknown>(url, {
      method: options?.method ?? 'POST',
      body: JSON.stringify(payload),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },
  mutasiMasukCancel: async (
    payload: { objekbadanno: string },
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<unknown> => {
    const url = joinUrl(BASE_URL, 'mutasimasuk/cancel')
    return await apiFetchJson<unknown>(url, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },
  mutasiKeluar: async (
    params?: MasterWpMutasiParams,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<MasterWpMutasiResult> => {
    const url = buildMutasiUrl('mutasikeluar', params)
    const response = await apiFetchJson<MasterWpMutasiResponse>(url, {
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
    const unwrapped = typeof response === 'object' && response !== null && 'data' in response ? (response as { data: unknown }).data : response
    const items = unwrapList(unwrapped as MaybeWrappedList<MasterWp>).map(normalizeMasterWp)
    const count = readListCount(response)
    return { items, count }
  },
  mutasiKeluarValidasi: async (
    payload: Record<string, unknown>,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal; method?: 'POST' | 'PUT' | 'PATCH' },
  ): Promise<unknown> => {
    const url = joinUrl(BASE_URL, 'mutasikeluar/validasi')
    return await apiFetchJson<unknown>(url, {
      method: options?.method ?? 'POST',
      body: JSON.stringify(payload),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
  },
  getByObjekbadanno: async (
    objekbadanno: string,
    options?: { is_match?: boolean },
  ): Promise<MasterWp | null> => {
    const url = buildListUrl({ objekbadanno, is_match: options?.is_match })
    const response = await apiFetchJson<MasterWpLookupResponse>(url)
    const list = unwrapList(response as MaybeWrappedList<MasterWp>)
    if (list.length > 0) return list[0]
    if (list.length == 0) return null
    const item = unwrapItem(response as MaybeWrappedItem<MasterWp>)
    if (item && typeof item === 'object') return item
    return null
  },
  getByObjekbadannoPublic: async (
    objekbadanno: string,
    options?: { is_match?: boolean; page?: number; limit?: number },
  ): Promise<MasterWp | null> => {
    const url = buildPublicLookupUrl(objekbadanno, options)
    const response = await apiFetchJson<MasterWpLookupResponse>(url)
    const list = unwrapList(response as MaybeWrappedList<MasterWp>)
    if (list.length > 0) return list[0]
    if (list.length == 0) return null
    const item = unwrapItem(response as MaybeWrappedItem<MasterWp>)
    if (item && typeof item === 'object') return item
    return null
  },
  create: async (payload: Omit<MasterWp, 'idwp'>): Promise<MasterWp> => {
    const response = await apiFetchJson<MaybeWrappedItem<MasterWp>>(BASE_URL, {
      method: 'POST',
      body: JSON.stringify(normalizeMasterWpPayload(payload)),
    })
    return normalizeMasterWp(unwrapItem(response))
  },
  createMutasi: async (
    payload: Omit<MasterWp, 'idwp'>,
    options?: { auth?: MasterWpAuth; signal?: AbortSignal },
  ): Promise<MasterWp> => {
    const response = await apiFetchJson<MaybeWrappedItem<MasterWp>>(joinUrl(BASE_URL, 'mutasi'), {
      method: 'POST',
      body: JSON.stringify(normalizeMasterWpPayload(payload)),
      headers: withAuthHeaders(options?.auth),
      signal: options?.signal,
    })
    return normalizeMasterWp(unwrapItem(response))
  },
  getById: async (idwp: number | string): Promise<MasterWp> => {
    const response = await apiFetchJson<MaybeWrappedItem<MasterWp>>(joinUrl(BASE_URL, `${idwp}/`))
    return normalizeMasterWp(unwrapItem(response))
  },
  update: async (
    idwp: number | string,
    payload: Record<string, unknown>,
  ): Promise<MasterWp> => {
    const shouldNormalizeFullPayload =
      'objekbadanno' in payload || 'kodepolisi' in payload || 'kodelokasi' in payload
    const requestBody = shouldNormalizeFullPayload
      ? normalizeMasterWpPayload(payload as Omit<MasterWp, 'idwp'>)
      : payload

    const response = await apiFetchJson<MaybeWrappedItem<MasterWp>>(joinUrl(BASE_URL, `${idwp}/`), {
      method: 'PATCH',
      body: JSON.stringify(requestBody),
    })
    return normalizeMasterWp(unwrapItem(response))
  },
  remove: async (idwp: number | string): Promise<void> => {
    await apiFetchJson<void>(joinUrl(BASE_URL, `${idwp}/`), { method: 'DELETE' })
  },
}

export async function listMasterWp(): Promise<MasterWp[]>
export async function listMasterWp(
  params: MasterWpListParams,
  options?: { auth?: MasterWpAuth; signal?: AbortSignal },
): Promise<MasterWpListResult>
export async function listMasterWp(
  params?: MasterWpListParams,
  options?: { auth?: MasterWpAuth; signal?: AbortSignal },
): Promise<MasterWp[] | MasterWpListResult> {
  const url = buildListUrl(params)
  const response = await apiFetchJson<unknown>(url, {
    headers: withAuthHeaders(options?.auth),
    signal: options?.signal,
  })
  const items = unwrapList(response as MaybeWrappedList<MasterWp>).map(normalizeMasterWp)
  const total = readListCount(response)
  const page = readListPage(response) ?? (typeof params?.page === 'number' ? params.page : null)
  const limit = readListLimit(response) ?? (typeof params?.limit === 'number' ? params.limit : null)
  if (params) {
    return {
      data: items,
      page,
      limit,
      total,
      items,
      count: total,
    }
  }
  return items
}
