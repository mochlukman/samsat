import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** MasterTargetPendapatanResponse; timestamp backend berupa string ISO. */
export type MasterTargetPendapatan = {
  idtargetd: number
  idjnsd: number
  tahun: number
  /** Decimal backend berupa string JSON; number juga diterima untuk request. */
  targetnilai: string | number | null
  status: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterTargetPendapatanCreateRequest = Pick<MasterTargetPendapatan, 'idjnsd' | 'tahun'> &
  Partial<Omit<MasterTargetPendapatan, 'idtargetd' | 'idjnsd' | 'tahun' | 'created_at' | 'updated_at'>>

export type MasterTargetPendapatanUpdateRequest = {
  [Key in keyof Omit<MasterTargetPendapatanCreateRequest, 'created_by'>]?: MasterTargetPendapatanCreateRequest[Key] | null
}

export type MasterTargetPendapatanRequestOptions = { signal?: AbortSignal }
export type MasterTargetPendapatanDeleteResponse = { message: string }

export const MASTERTARGETPENDAPATAN_API_BASE_URL = apiV1Url('targetpendapatan')
const COLLECTION_URL = `${MASTERTARGETPENDAPATAN_API_BASE_URL}/`

/** Backend mengembalikan seluruh target pendapatan sebagai array, tanpa pagination/filter. */
export const listMasterTargetPendapatan = (
  options?: MasterTargetPendapatanRequestOptions,
): Promise<MasterTargetPendapatan[]> =>
  apiFetchJson<MasterTargetPendapatan[]>(COLLECTION_URL, { method: 'GET', signal: options?.signal })

export const getMasterTargetPendapatan = (
  idtargetd: number,
  options?: MasterTargetPendapatanRequestOptions,
): Promise<MasterTargetPendapatan> =>
  apiFetchJson<MasterTargetPendapatan>(joinUrl(COLLECTION_URL, String(idtargetd)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterTargetPendapatan = (
  payload: MasterTargetPendapatanCreateRequest,
  options?: MasterTargetPendapatanRequestOptions,
): Promise<MasterTargetPendapatan> =>
  apiFetchJson<MasterTargetPendapatan>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterTargetPendapatan = (
  idtargetd: number,
  payload: MasterTargetPendapatanUpdateRequest,
  options?: MasterTargetPendapatanRequestOptions,
): Promise<MasterTargetPendapatan> =>
  apiFetchJson<MasterTargetPendapatan>(joinUrl(COLLECTION_URL, String(idtargetd)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterTargetPendapatan = (
  idtargetd: number,
  options?: MasterTargetPendapatanRequestOptions,
): Promise<MasterTargetPendapatanDeleteResponse> =>
  apiFetchJson<MasterTargetPendapatanDeleteResponse>(joinUrl(COLLECTION_URL, String(idtargetd)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterTargetPendapatanApi = {
  list: listMasterTargetPendapatan,
  getById: getMasterTargetPendapatan,
  create: createMasterTargetPendapatan,
  update: updateMasterTargetPendapatan,
  remove: deleteMasterTargetPendapatan,
}
