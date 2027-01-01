import { unwrapListResponse } from './listResponse'
import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** MasterBankResponse; timestamp backend berupa string ISO. */
export type MasterBank = {
  idbank: number
  kodebank: string
  namabank: string
  akronimbank: string | null
  cabangbank: string | null
  alamatbank: string | null
  status: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterBankCreateRequest = Pick<MasterBank, 'kodebank' | 'namabank'> &
  Partial<Omit<MasterBank, 'idbank' | 'kodebank' | 'namabank' | 'created_at' | 'updated_at'>>

export type MasterBankUpdateRequest = {
  [Key in keyof Omit<MasterBankCreateRequest, 'created_by'>]?: MasterBankCreateRequest[Key] | null
}

export type MasterBankRequestOptions = { signal?: AbortSignal }
export type MasterBankDeleteResponse = { message: string }

export const MASTERBANK_API_BASE_URL = apiV1Url('masterbank')
const COLLECTION_URL = `${MASTERBANK_API_BASE_URL}/`

/** Backend mengembalikan seluruh bank sebagai array, tanpa pagination/filter. */
export const listMasterBank = async (
  options?: MasterBankRequestOptions,
): Promise<MasterBank[]> =>
  unwrapListResponse<MasterBank>(await apiFetchJson<unknown>(COLLECTION_URL, { method: 'GET', signal: options?.signal }))

export const getMasterBank = (
  idbank: number,
  options?: MasterBankRequestOptions,
): Promise<MasterBank> =>
  apiFetchJson<MasterBank>(joinUrl(COLLECTION_URL, String(idbank)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterBank = (
  payload: MasterBankCreateRequest,
  options?: MasterBankRequestOptions,
): Promise<MasterBank> =>
  apiFetchJson<MasterBank>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterBank = (
  idbank: number,
  payload: MasterBankUpdateRequest,
  options?: MasterBankRequestOptions,
): Promise<MasterBank> =>
  apiFetchJson<MasterBank>(joinUrl(COLLECTION_URL, String(idbank)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterBank = (
  idbank: number,
  options?: MasterBankRequestOptions,
): Promise<MasterBankDeleteResponse> =>
  apiFetchJson<MasterBankDeleteResponse>(joinUrl(COLLECTION_URL, String(idbank)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterBankApi = {
  list: listMasterBank,
  getById: getMasterBank,
  create: createMasterBank,
  update: updateMasterBank,
  remove: deleteMasterBank,
}
