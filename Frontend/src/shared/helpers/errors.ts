type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null

const formatErrorsObject = (errors: unknown): string | null => {
  if (!isRecord(errors)) return null

  const parts: string[] = []
  for (const [key, value] of Object.entries(errors)) {
    if (typeof value === 'string' && value.trim()) {
      parts.push(`${key}: ${value.trim()}`)
      continue
    }
    if (Array.isArray(value)) {
      const messages = value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
      if (messages.length) parts.push(`${key}: ${messages.join(', ')}`)
      continue
    }
    if (isRecord(value)) {
      const nested = formatErrorsObject(value)
      if (nested) parts.push(`${key}: ${nested}`)
    }
  }

  return parts.length ? parts.join('\n') : null
}

const readApiBodyMessage = (body: unknown): string | null => {
  if (typeof body === 'string') return body.trim() || null
  if (!isRecord(body)) return null

  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const detail = typeof body.detail === 'string' ? body.detail.trim() : ''

  const errorsText = formatErrorsObject(body.errors)
  const best = detail || message || errorsText || ''
  return best ? best : null
}

export const getErrorMessage = (error: unknown, fallback = 'Terjadi kesalahan.'): string => {
  if (typeof error === 'string' && error.trim()) return error.trim()

  if (error instanceof TypeError) {
    const message = error.message?.trim() ?? ''
    if (message) {
      const normalized = message.toLowerCase()
      if (normalized.includes('failed to fetch') || normalized.includes('networkerror')) {
        return `${fallback}\n(Network/CORS: request diblokir browser atau server tidak bisa diakses.)`
      }
      return message
    }
  }

  if (error instanceof Error) {
    const message = error.message?.trim()
    if (message) return message
  }

  if (isRecord(error)) {
    if (typeof error.message === 'string' && error.message.trim()) return error.message.trim()
    if ('body' in error) {
      const bodyMessage = readApiBodyMessage(error.body)
      if (bodyMessage) return bodyMessage
    }
  }

  return fallback
}

