import { apiV1Url } from './api'
import { apiFetchJson } from './http'
import { getTransparansiDataPublik } from './masterkabkota'

export type MasterKabKota = {
  idkabkota: number
  idprovinsi: number
  nmkabkota: string
  akronim: string | null
  ibukota: string | null
  status: string
  bpkbid: string | null
  kdkabkota: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterKabKotaCreate = {
  idprovinsi: number
  nmkabkota: string
  akronim: string
  ibukota: string
  status: string
  bpkbid: string
  kdkabkota?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterKabKotaUpdate = {
  idprovinsi?: number | null
  nmkabkota?: string | null
  akronim?: string | null
  ibukota?: string | null
  status?: string | null
  bpkbid?: string | null
  kdkabkota?: string | null
  updated_by?: string | null
}

export type MasterKecamatan = {
  idkecamatan: number
  idkabkota: number
  nmkecamatan: string
  alamat: string | null
  telepon: string | null
  status: string
  kdkecamatan: string | null
  fax: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterKecamatanCreate = {
  idkabkota: number
  nmkecamatan: string
  alamat: string
  telepon: string
  status: string
  kdkecamatan?: string | null
  fax?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterKecamatanUpdate = {
  idkabkota?: number | null
  nmkecamatan?: string | null
  alamat?: string | null
  telepon?: string | null
  status?: string | null
  kdkecamatan?: string | null
  fax?: string | null
  updated_by?: string | null
}

export type MasterKelurahan = {
  idkelurahan: number
  idkecamatan: number
  nmkelurahan: string
  alamat: string | null
  telepon: string | null
  status: string
  kdkelurahan: string | null
  kodepos: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterKelurahanCreate = {
  idkecamatan: number
  nmkelurahan: string
  alamat: string
  telepon: string
  status: string
  kdkelurahan?: string | null
  kodepos?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterKelurahanUpdate = {
  idkecamatan?: number | null
  nmkelurahan?: string | null
  alamat?: string | null
  telepon?: string | null
  status?: string | null
  kdkelurahan?: string | null
  kodepos?: string | null
  updated_by?: string | null
}

export type MasterRw = {
  idrw: number
  idkelurahan: number
  alamat: string | null
  status: string
  kdrw: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterRwCreate = {
  idkelurahan: number
  alamat: string
  status: string
  kdrw?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterRwUpdate = {
  idkelurahan?: number | null
  alamat?: string | null
  status?: string | null
  kdrw?: string | null
  updated_by?: string | null
}

export type MasterRt = {
  idrt: number
  idrw: number
  status: string
  kdrt: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterRtCreate = {
  idrw: number
  status: string
  kdrt?: string | null
  created_by?: string | null
  updated_by?: string | null
}

export type MasterRtUpdate = {
  idrw?: number | null
  status?: string | null
  kdrt?: string | null
  updated_by?: string | null
}

export type WilayahRequestOptions = { signal?: AbortSignal }
export type WilayahPage<T> = { total: number; items: T[] }
export type WilayahDropdownParams = { page?: number; limit?: number; search?: string }
export type RwDropdownItem = { idrw: number; kdrw: string | null; label: string; value: string }

const query = (params: object) => {
  const result = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) result.set(key, String(value))
  })
  return result.size ? `?${result}` : ''
}

const crud = <Read, Create, Update>(resource: string) => {
  const base = apiV1Url(resource)
  return {
    list: (options?: WilayahRequestOptions) => apiFetchJson<Read[]>(`${base}/`, options),
    getById: (id: number, options?: WilayahRequestOptions) => apiFetchJson<Read>(`${base}/${id}`, options),
    create: (payload: Create, options?: WilayahRequestOptions) => apiFetchJson<Read>(`${base}/`, { ...options, method: 'POST', body: JSON.stringify(payload) }),
    update: (id: number, payload: Update, options?: WilayahRequestOptions) => apiFetchJson<Read>(`${base}/${id}`, { ...options, method: 'PUT', body: JSON.stringify(payload) }),
    remove: (id: number, options?: WilayahRequestOptions) => apiFetchJson<{ message: string }>(`${base}/${id}`, { ...options, method: 'DELETE' }),
  }
}
const dropdown = <T, P extends WilayahDropdownParams = WilayahDropdownParams>(resource: string) =>
  (params: P = {} as P, options?: WilayahRequestOptions) =>
    apiFetchJson<WilayahPage<T>>(`${apiV1Url(resource)}/dropdown${query(params)}`, options)

const kabkota = {
  ...crud<MasterKabKota, MasterKabKotaCreate, MasterKabKotaUpdate>('masterkabkota'),
  dropdown: dropdown<MasterKabKota>('masterkabkota'),
  transparansi: getTransparansiDataPublik,
}
const kecamatan = {
  ...crud<MasterKecamatan, MasterKecamatanCreate, MasterKecamatanUpdate>('masterkecamatan'),
  dropdown: dropdown<MasterKecamatan>('masterkecamatan'),
  // Collection endpoints do not support parent filters; filter their complete result locally.
  listByKabKota: async (id: number, options?: WilayahRequestOptions) =>
    (await kecamatan.list(options)).filter(item => item.idkabkota === id),
}
const kelurahan = {
  ...crud<MasterKelurahan, MasterKelurahanCreate, MasterKelurahanUpdate>('masterkelurahan'),
  dropdown: dropdown<MasterKelurahan>('masterkelurahan'),
  listByKecamatan: async (id: number, options?: WilayahRequestOptions) =>
    (await kelurahan.list(options)).filter(item => item.idkecamatan === id),
}
const rw = {
  ...crud<MasterRw, MasterRwCreate, MasterRwUpdate>('masterrw'),
  dropdown: dropdown<RwDropdownItem, WilayahDropdownParams & { idkelurahan?: number }>('masterrw'),
  listByKelurahan: (id: number, options?: WilayahRequestOptions) =>
    apiFetchJson<MasterRw[]>(`${apiV1Url('masterrw')}/by-kelurahan/${id}`, options),
}
const rt = {
  ...crud<MasterRt, MasterRtCreate, MasterRtUpdate>('masterrt'),
  list: (params: { page?: number; limit?: number; idrw?: number } = {}, options?: WilayahRequestOptions) =>
    apiFetchJson<MasterRt[]>(`${apiV1Url('masterrt')}/${query(params)}`, options),
  dropdown: dropdown<MasterRt, WilayahDropdownParams & { idrw?: number }>('masterrt'),
  listByRw: async (idrw: number, options?: WilayahRequestOptions): Promise<MasterRt[]> => {
    const result: MasterRt[] = []
    for (let page = 1; ; page += 1) {
      const batch = await rt.list({ page, limit: 200, idrw }, options)
      result.push(...batch)
      if (batch.length < 200) return result
    }
  },
}

export const masterWilayahApi = { kabkota, kecamatan, kelurahan, rw, rt }
