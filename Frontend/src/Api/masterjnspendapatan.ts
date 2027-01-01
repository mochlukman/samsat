import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

/** MasterJnsPendapatanResponse; timestamp backend berupa string ISO. */
export type MasterJnsPendapatan = {
  idjnsd: number
  nmjnspendapatan: string
  parentid: number | null
  kdrek: string | null
  jatuhtempo: number | null
  status: string | null
  selfassessment: string | null
  katid: string | null
  stberharga: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type MasterJnsPendapatanCreateRequest = Pick<MasterJnsPendapatan, 'nmjnspendapatan'> &
  Partial<
    Omit<
      MasterJnsPendapatan,
      'idjnsd' | 'nmjnspendapatan' | 'created_at' | 'updated_at'
    >
  >

export type MasterJnsPendapatanUpdateRequest = {
  [Key in keyof Omit<MasterJnsPendapatanCreateRequest, 'created_by'>]?: MasterJnsPendapatanCreateRequest[Key] | null
}

export type MasterJnsPendapatanRequestOptions = {
  parentid?: number | string | null
  signal?: AbortSignal
}
export type MasterJnsPendapatanDeleteResponse = { message: string }

export const MASTERJNSPENDAPATAN_API_BASE_URL = apiV1Url('masterjnspendapatan')
const COLLECTION_URL = `${MASTERJNSPENDAPATAN_API_BASE_URL}/`

/** Mengambil daftar jenis pendapatan dengan filter parentid opsional. */
export const listMasterJnsPendapatan = (
  options?: MasterJnsPendapatanRequestOptions,
): Promise<MasterJnsPendapatan[]> => {
  const url = new URL(COLLECTION_URL)
  const parentId = options?.parentid
  if (parentId != null && parentId !== '') {
    url.searchParams.set('parentid', String(parentId))
  }
  return apiFetchJson<MasterJnsPendapatan[]>(url.toString(), {
    method: 'GET',
    signal: options?.signal,
  })
}

export const getMasterJnsPendapatan = (
  idjnsd: number,
  options?: MasterJnsPendapatanRequestOptions,
): Promise<MasterJnsPendapatan> =>
  apiFetchJson<MasterJnsPendapatan>(joinUrl(COLLECTION_URL, String(idjnsd)), {
    method: 'GET',
    signal: options?.signal,
  })

export const createMasterJnsPendapatan = (
  payload: MasterJnsPendapatanCreateRequest,
  options?: MasterJnsPendapatanRequestOptions,
): Promise<MasterJnsPendapatan> =>
  apiFetchJson<MasterJnsPendapatan>(COLLECTION_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const updateMasterJnsPendapatan = (
  idjnsd: number,
  payload: MasterJnsPendapatanUpdateRequest,
  options?: MasterJnsPendapatanRequestOptions,
): Promise<MasterJnsPendapatan> =>
  apiFetchJson<MasterJnsPendapatan>(joinUrl(COLLECTION_URL, String(idjnsd)), {
    method: 'PUT',
    body: JSON.stringify(payload),
    signal: options?.signal,
  })

export const deleteMasterJnsPendapatan = (
  idjnsd: number,
  options?: MasterJnsPendapatanRequestOptions,
): Promise<MasterJnsPendapatanDeleteResponse> =>
  apiFetchJson<MasterJnsPendapatanDeleteResponse>(joinUrl(COLLECTION_URL, String(idjnsd)), {
    method: 'DELETE',
    signal: options?.signal,
  })

export const masterJnsPendapatanApi = {
  list: listMasterJnsPendapatan,
  getById: getMasterJnsPendapatan,
  create: createMasterJnsPendapatan,
  update: updateMasterJnsPendapatan,
  remove: deleteMasterJnsPendapatan,
}

