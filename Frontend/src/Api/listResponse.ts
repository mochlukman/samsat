/** Accept collection arrays and the collection wrappers used by the API. */
export const unwrapListResponse = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[]
  if (typeof payload === 'object' && payload !== null) {
    const record = payload as Record<string, unknown>
    for (const key of ['data', 'results', 'items', 'value']) {
      if (record[key] !== undefined) return unwrapListResponse<T>(record[key])
    }
  }
  throw new Error('Format respons daftar data tidak dikenali.')
}
