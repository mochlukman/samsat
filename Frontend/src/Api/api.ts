import { joinUrl } from './http'

const readEnvString = (key: string) => {
  const env = import.meta.env as Record<string, unknown>
  const value = env?.[key]
  return typeof value === 'string' ? value : undefined
}

const normalizeBaseUrl = (value: string) => value.trim().replace(/\/+$/, '')

/**
 * Configure backend base URL via Vite env:
 * - Optional override: `VITE_API_BASE_URL=...`
 * - Defaults:
 *   - dev: `http://127.0.0.1:8000`
 *   - build/production: `http://esamsatdemo-api.usadi.co.id`
 */
export const API_BASE_URL = (() => {
  const raw = readEnvString('VITE_API_BASE_URL')
  if (typeof raw === 'string' && raw.trim()) return normalizeBaseUrl(raw)

  return import.meta.env.PROD
    ? 'http://esamsatdemo-api.usadi.co.id'
    : 'http://127.0.0.1:8000'
})()

export const API_V1_BASE_URL = joinUrl(API_BASE_URL, 'api/v1')

export const apiV1Url = (path: string) => joinUrl(API_V1_BASE_URL, path)
