import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** MasterLiburResponse; timestamp backend berupa string ISO. */
export type MasterLibur = {
  idlibur: number
  idkabkota: number
  level: string
  /** Tanggal kalender dengan format YYYY-MM-DD. */
  tanggal: string | null
  namalibur: string | null
  keterangan: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterLiburCreateRequest = Pick<MasterLibur, 'idkabkota' | 'level'> &
  Partial<Omit<MasterLibur, 'idlibur' | 'idkabkota' | 'level' | 'created_at' | 'updated_at'>>

export type MasterLiburUpdateRequest = {
  [Key in keyof Omit<MasterLiburCreateRequest, 'created_by'>]?: MasterLiburCreateRequest[Key] | null
}

export type MasterLiburRequestOptions = { signal?: AbortSignal }
export type MasterLiburDeleteResponse = { message: string }

export const MASTERLIBUR_API_BASE_URL = apiV1Url('masterlibur')
const COLLECTION_URL = `${MASTERLIBUR_API_BASE_URL}/`

/** Backend mengembalikan seluruh hari libur sebagai array, tanpa pagination/filter. */
export const listMasterLibur = (
  options?: MasterLiburRequestOptions,
): Promise<MasterLibur[]> =>
  apiFetchJson<MasterLibur[]>(COLLECTION_URL, { method: 'GET', signal: options?.signal })

export const getMasterLibur = (
  idlibur: number,
  options?: MasterLiburRequestOptions,
): Promise<MasterLibur> =>
  apiFetchJson<MasterLibur>(joinUrl(COLLECTION_URL, String(idlibur)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterLibur = (
  payload: MasterLiburCreateRequest,
  options?: MasterLiburRequestOptions,
): Promise<MasterLibur> =>
  apiFetchJson<MasterLibur>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterLibur = (
  idlibur: number,
  payload: MasterLiburUpdateRequest,
  options?: MasterLiburRequestOptions,
): Promise<MasterLibur> =>
  apiFetchJson<MasterLibur>(joinUrl(COLLECTION_URL, String(idlibur)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterLibur = (
  idlibur: number,
  options?: MasterLiburRequestOptions,
): Promise<MasterLiburDeleteResponse> =>
  apiFetchJson<MasterLiburDeleteResponse>(joinUrl(COLLECTION_URL, String(idlibur)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterLiburApi = {
  list: listMasterLibur,
  getById: getMasterLibur,
  create: createMasterLibur,
  update: updateMasterLibur,
  remove: deleteMasterLibur,
}
