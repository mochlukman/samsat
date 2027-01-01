import { apiFetchJson } from './http'
import { apiV1Url } from './api'

export type InfoPemdaItem = {
  pemda_id?: string | number | null
  pemdaid?: string | number | null
  paramvalue?: string | number | null
}

type MaybeWrappedList<T> =
  | T[]
  | { data: T[] | MaybeWrappedList<T> }
  | { results: T[] | MaybeWrappedList<T> }
  | { items: T[] | MaybeWrappedList<T> }
  | { value: T[] | MaybeWrappedList<T> }
const BASE_URL = `${apiV1Url('infopemda')}/`
const STORAGE_PREFIX = 'infopemda:'
export const INFOPEMDA_READY_EVENT = 'infopemda:ready'

const unwrapList = <T,>(payload: MaybeWrappedList<T>, depth = 0): T[] => {
  if (Array.isArray(payload)) return payload
  if (depth > 5 || typeof payload !== 'object' || payload === null) return []

  const candidateKeys = ['value', 'data', 'results', 'items'] as const
  for (const key of candidateKeys) {
    if (key in payload) {
      const next = (payload as Record<string, unknown>)[key]
      if (Array.isArray(next)) return next as T[]
      if (typeof next === 'object' && next !== null) {
        const nested = unwrapList(next as MaybeWrappedList<T>, depth + 1)
        if (nested.length) return nested
      }
    }
  }

  return []
}

const normalizeKey = (value: string | number | null | undefined): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed ? trimmed : null
  }
  return null
}

const normalizeValue = (value: string | number | null | undefined): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string') return value
  return null
}

const isBrowser = () => typeof window !== 'undefined'

export async function listInfoPemda(options?: { signal?: AbortSignal }): Promise<InfoPemdaItem[]> {
  const response = await apiFetchJson<MaybeWrappedList<InfoPemdaItem>>(BASE_URL, { signal: options?.signal })
  return unwrapList(response)
}

export const clearInfoPemdaStorage = () => {
  if (!isBrowser()) return
  const storage = window.sessionStorage
  for (let i = storage.length - 1; i >= 0; i -= 1) {
    const key = storage.key(i)
    if (key && key.startsWith(STORAGE_PREFIX)) {
      storage.removeItem(key)
    }
  }
}

export const setInfoPemdaStorage = (items: InfoPemdaItem[]) => {
  if (!isBrowser()) return
  const storage = window.sessionStorage
  items.forEach((item) => {
    const key = normalizeKey(item.pemda_id ?? item.pemdaid)
    const value = normalizeValue(item.paramvalue)
    if (!key || value === null) return
    storage.setItem(`${STORAGE_PREFIX}${key}`, value)
  })
}

export const getInfoPemdaValue = (pemdaId: string | number) => {
  if (!isBrowser()) return null
  const key = normalizeKey(pemdaId)
  if (!key) return null
  return window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`)
}

export const preloadInfoPemdaStorage = async () => {
  if (!isBrowser()) return
  clearInfoPemdaStorage()
  try {
    const items = await listInfoPemda()
    setInfoPemdaStorage(items)
    window.dispatchEvent(new CustomEvent(INFOPEMDA_READY_EVENT))
  } catch (error) {
    console.error('Failed to preload info pemda', error)
  }
}
