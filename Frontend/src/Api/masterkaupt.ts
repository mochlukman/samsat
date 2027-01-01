import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** MasterKauptResponse; timestamp backend berupa string ISO. */
export type MasterKaupt = {
  idkaupt: number
  idupt: number
  idpegawai: number | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterKauptCreateRequest = Pick<MasterKaupt, 'idupt'> &
  Partial<Omit<MasterKaupt, 'idkaupt' | 'idupt' | 'created_at' | 'updated_at'>>

export type MasterKauptUpdateRequest = {
  [Key in keyof Omit<MasterKauptCreateRequest, 'created_by'>]?: MasterKauptCreateRequest[Key] | null
}

export type MasterKauptRequestOptions = { signal?: AbortSignal }
export type MasterKauptDeleteResponse = { message: string }

export const MASTERKAUPT_API_BASE_URL = apiV1Url('masterkaupt')
const COLLECTION_URL = `${MASTERKAUPT_API_BASE_URL}/`

/** Backend mengembalikan seluruh kepala UPT sebagai array, tanpa pagination/filter. */
export const listMasterKaupt = (
  options?: MasterKauptRequestOptions,
): Promise<MasterKaupt[]> =>
  apiFetchJson<MasterKaupt[]>(COLLECTION_URL, { method: 'GET', signal: options?.signal })

export const getMasterKaupt = (
  idkaupt: number,
  options?: MasterKauptRequestOptions,
): Promise<MasterKaupt> =>
  apiFetchJson<MasterKaupt>(joinUrl(COLLECTION_URL, String(idkaupt)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterKaupt = (
  payload: MasterKauptCreateRequest,
  options?: MasterKauptRequestOptions,
): Promise<MasterKaupt> =>
  apiFetchJson<MasterKaupt>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterKaupt = (
  idkaupt: number,
  payload: MasterKauptUpdateRequest,
  options?: MasterKauptRequestOptions,
): Promise<MasterKaupt> =>
  apiFetchJson<MasterKaupt>(joinUrl(COLLECTION_URL, String(idkaupt)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterKaupt = (
  idkaupt: number,
  options?: MasterKauptRequestOptions,
): Promise<MasterKauptDeleteResponse> =>
  apiFetchJson<MasterKauptDeleteResponse>(joinUrl(COLLECTION_URL, String(idkaupt)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterKauptApi = {
  list: listMasterKaupt,
  getById: getMasterKaupt,
  create: createMasterKaupt,
  update: updateMasterKaupt,
  remove: deleteMasterKaupt,
}
