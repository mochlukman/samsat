import { apiFetchJson } from './http'
import { apiV1Url } from './api'

// Helper types for unwrapping API responses
type MaybeWrappedList<T> = T[] | { data: T[] } | { results: T[] } | { items: T[] } | { value: T[] }
// type MaybeWrappedItem<T> = T | { data: T } | { result: T }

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

// const unwrapItem = <T,>(payload: MaybeWrappedItem<T>): T => {
//   if (typeof payload === 'object' && payload !== null) {
//     if ('data' in payload) return (payload as { data: T }).data
//     if ('result' in payload) return (payload as { result: T }).result
//   }
//   return payload as T
// }

const buildQuery = (params: any) => {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null) return
    qs.append(k, String(v))
  })
  const str = qs.toString()
  return str ? `?${str}` : ''
}

// ---------------------------------------------------------------------------
// 1️⃣ List STS (paginated & filterable)
// ---------------------------------------------------------------------------
export interface ListSetoranParams {
  page?: number
  limit?: number
  tahun?: number
  idupt?: number
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  // Additional search parameters
  nosts?: string
  penyetor?: string
  tglsts?: string // YYYY-MM-DD
  kdrek?: string
  is_match?: boolean
}

// Di dalam setoranpajak.ts

export interface SetoranPajakItem {
  idsts: number
  nosts: string
  penyetor: string
  tglsts: string
  idupt: number
  nmupt: string
  uptd_penyetor: string // Tambahkan ini agar match dengan config UI
  jumlah: number
  can_edit: boolean
  can_delete: boolean
  [key: string]: string | number | boolean
}

// Update fungsi listSetoranPajak agar mengembalikan data yang lebih bersih 
// jika Anda ingin langsung memproses list-nya
export const listSetoranPajak = async (params: ListSetoranParams = {}) => {
  const url = apiV1Url('/setoran-pajak' + buildQuery(params))
  const response = await apiFetchJson<any>(url)

  let items: SetoranPajakItem[] = []
  let total = 0
  let page = params.page || 1
  let limit = params.limit || 5
  let total_pages = 1

  if (Array.isArray(response)) {
    items = response
    total = items.length
  } else if (response && typeof response === 'object') {
    const dataObj = response.data || response
    if (Array.isArray(dataObj)) {
      items = dataObj
      total = items.length
    } else if (dataObj && typeof dataObj === 'object') {
      if (Array.isArray(dataObj.items)) {
        items = dataObj.items
      } else if (Array.isArray(dataObj.data)) {
        items = dataObj.data
      } else if (Array.isArray(dataObj.results)) {
        items = dataObj.results
      }
      total = dataObj.total ?? dataObj.count ?? dataObj.totalItems ?? items.length
      page = dataObj.page ?? page
      limit = dataObj.limit ?? limit
      total_pages = dataObj.total_pages ?? dataObj.totalPages ?? (Math.ceil(total / (limit || 1)) || 1)
    }
  }

  const mappedItems = items.map((item: any) => ({
    ...item,
    uptd_penyetor: item.uptd_penyetor || item.nmupt || ''
  }))

  return {
    status: response?.status || 'success',
    data: {
      items: mappedItems,
      can_create: response?.data?.can_create === true,
      allowed_units: response?.data?.allowed_units as number | number[] | null,
      total,
      page,
      limit,
      total_pages
    }
  }
}

export interface SetoranPajakPaginatedResponse {
  status: string
  data: {
    items: SetoranPajakItem[]
    total: number
    page?: number
    limit?: number
    total_pages?: number
  }
}

// ---------------------------------------------------------------------------
// 3.1 Get Bendahara list for dropdown
// ---------------------------------------------------------------------------
export interface Bendahara {
  idupt: number | null;
  idbend: number;
  nama: string;
  jabatan: string;
  nipbend?: string;
}

export const getBendaharaList = async (payload?: Partial<Bendahara>) => {
  // Jika payload ada, ubah jadi query string, misal: ?idbend=48
  const queryString = payload ? new URLSearchParams(payload as any).toString() : '';
  const url = apiV1Url(`/setoran-pajak/bendahara${queryString ? `?${queryString}` : ''}`);

  const response = await apiFetchJson<MaybeWrappedList<Bendahara>>(url, {
    method: 'GET' // GET tidak pakai 'body'
  });
  return unwrapList(response);
}

// ---------------------------------------------------------------------------
// 3.2 Create new STS header
// ---------------------------------------------------------------------------
export interface CreateSetoranPayload {
  tglsts: string // YYYY-MM-DD
  keterangan: string
  idupt: number
  idbend: number
}

export const createSetoranPajak = async (payload: CreateSetoranPayload) => {
  const url = apiV1Url('/setoran-pajak')
  return apiFetchJson<any>(url, { method: 'POST', body: JSON.stringify(payload) })
}

// ---------------------------------------------------------------------------
// 4.1 Get STS detail (header + details + rekap)
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Types for Detail Response
// ---------------------------------------------------------------------------

export interface DetailLineItem {
  idstsdet: number
  skp: string
  noseri: string
  masa_stnk: string
  jenis_kendaraan: string
  nopol: string
  nama_pemilik: string
  tarif_pajak: number
  denda: number
}

export interface RekapItem {
  kdrek: string
  jenis_pajak: string
  jumlah: number
}

export interface SetoranPajakDetail {
  can_edit: boolean
  can_add_detail: boolean
  idupt: number
  idsts: number
  nosts: string
  tglsts: string
  keterangan: string
  uptd_penyetor: string
  penyetor: string
  statbayar: string
  details: DetailLineItem[]
  rekap: RekapItem[]
  total_setoran: string | number
}

export interface SetoranPajakDetailResponse {
  status: string
  data: SetoranPajakDetail
}

export const getSetoranDetail = async (idsts: number) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}/detail`)
  const response = await apiFetchJson<SetoranPajakDetailResponse>(url)
  return response.data
}

// ---------------------------------------------------------------------------
// 4.2 Get available payments for adding new details
// ---------------------------------------------------------------------------
export interface AvailablePaymentItem {
  idbayar?: number;
  noseri: string;
  skp: string;
  masa_stnk: string;
  nopol: string;
  pemilik: string;
  kdrek: string;
  jenis_kendaraan: string;
  jenis_tarif: string;
  tipe: string;
  jumlah: number;
  idkohir: number;
}

export type AvailablePaymentsData =
  | AvailablePaymentItem[]
  | { data: AvailablePaymentItem[] }
  | { items: AvailablePaymentItem[] }

export interface AvailablePaymentsResponse {
  status: string;
  data: AvailablePaymentsData;
}

/**
 * @param idsts 
 * @param tglbayar 
 */
export const getAvailablePayments = async (
  idsts: number,
  tglbayar?: string | null,
) => {
  const query = tglbayar ? `?tglbayar=${tglbayar}` : "";
  const url = apiV1Url(`/setoran-pajak/${idsts}/available-payments${query}`);
  const response = await apiFetchJson<AvailablePaymentsResponse>(url);

  return response.data;
};

// ---------------------------------------------------------------------------
// 4.3 Save details in bulk
// ---------------------------------------------------------------------------
export interface BulkDetailItem {
  idjnsd: number
  nilaists: number | string
  idbayar: number | null
  nokohir: string
  tipe: string
}

export interface SaveDetailsPayload {
  items: BulkDetailItem[]
}

export const saveDetailsBulk = async (idsts: number, payload: SaveDetailsPayload) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}/detail`)
  return apiFetchJson<any>(url, { method: 'POST', body: JSON.stringify(payload) })
}
// ---------------------------------------------------------------------------
// 5️⃣ Update STS header
// ---------------------------------------------------------------------------
export const updateSetoranHeader = async (idsts: number, payload: Partial<CreateSetoranPayload>) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}`)
  return apiFetchJson<any>(url, { method: 'PUT', body: JSON.stringify(payload) })
}

// ---------------------------------------------------------------------------
// 6️⃣ Delete STS (header + details)
// ---------------------------------------------------------------------------
export const deleteSetoran = async (idsts: number) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}`)
  return apiFetchJson<any>(url, { method: 'DELETE' })
}

// ---------------------------------------------------------------------------
// 7️⃣ Update / Delete a detail line
// ---------------------------------------------------------------------------
export const updateDetailLine = async (
  idsts: number,
  idstsdet: number,
  payload: { idrekd?: number; nilaists?: number; jenis?: string },
) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}/detail/${idstsdet}`)
  return apiFetchJson<any>(url, { method: 'PUT', body: JSON.stringify(payload) })
}

export const deleteDetailLine = async (idsts: number, idstsdet: number) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}/detail/${idstsdet}`)
  return apiFetchJson<any>(url, { method: 'DELETE' })
}

// ---------------------------------------------------------------------------
// 8️⃣ Pegawai list for signature selection (print)
// ---------------------------------------------------------------------------
export type SetoranPajakPegawai = {
  idpegawai: number
  nama?: string | null
  nip?: string | null
}

export const getPegawaiList = async (options?: { signal?: AbortSignal; idupt?: number }) => {
  const url = apiV1Url('/setoran-pajak/pegawai' + buildQuery({ idupt: options?.idupt }))
  return apiFetchJson<{ status: string; data: SetoranPajakPegawai[] }>(url, options)
}

// ---------------------------------------------------------------------------
// 8️⃣2 Get cetak/print data
// ---------------------------------------------------------------------------
export interface CetakParams {
  format?: string // sts | rekap | rinci
  is_add_an?: boolean
  user_signature_id?: number
}

export const getCetakData = async (idsts: number, params: CetakParams) => {
  const url = apiV1Url(`/setoran-pajak/${idsts}/cetak${buildQuery(params)}`)
  return apiFetchJson<any>(url)
}
