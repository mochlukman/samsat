const secureDefault = 'https://esamsatdemo-api.usadi.co.id'

export function apiBase(raw: string | undefined, development: boolean, deployment?: string) {
  const site = deployment ? new URL(deployment) : undefined
  const fallback = development ? 'http://127.0.0.1:8000' : secureDefault
  const base = raw?.trim() || fallback
  const url = new URL(base, site?.origin)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must be an HTTP(S) URL without credentials, query or fragment.')
  }
  if (site && site.protocol !== url.protocol) {
    throw new Error('DEPLOY_URL and VITE_API_BASE_URL must use the same protocol.')
  }
  return url.href.replace(/\/+$/, '')
}

export function useCookieSession(api: string, pageProtocol: string) {
  const protocol = new URL(api).protocol
  if (pageProtocol === 'https:' && protocol === 'http:') {
    throw new Error('Halaman HTTPS memerlukan alamat API HTTPS.')
  }
  return pageProtocol === 'https:' && protocol === 'https:'
}

export function buildCsp(api: string) {
  const url = new URL(api)
  const secure = url.protocol === 'https:'
  return [
    "default-src 'self'", "base-uri 'self'", "object-src 'none'", "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob: https:",
    "connect-src 'self' https:" + (secure ? '' : ' ' + url.origin),
    "frame-src 'self' blob:", "worker-src 'self' blob:", "form-action 'self'",
    ...(secure ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}
