import { joinUrl } from './http'
import { useCookieSession } from '../shared/config/transport'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string
export const USE_COOKIE_SESSION = useCookieSession(API_BASE_URL, window.location.protocol)

export const API_V1_BASE_URL = joinUrl(API_BASE_URL, 'api/v1')

export const apiV1Url = (path: string) => joinUrl(API_V1_BASE_URL, path)
