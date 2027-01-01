import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { preloadInfoPemdaStorage } from '../Api/infopemda'
import { PRIMARY_COLOR } from '../shared/config/env'
import { appRouter } from './router'
import '../index.css'
import '../presentation/interface.css'

// ─── Apply env-driven primary color as a CSS custom property ───────────────
// This makes --color-primary available to every CSS rule in the app.
document.documentElement.style.setProperty('--color-primary', PRIMARY_COLOR)

const cleanupAuthScopedStorage = () => {
  if (typeof window === 'undefined') return

  for (const key of ['samsat-user', 'samsat-access-token', 'samsat-token-type', 'samsat-access']) {
    window.localStorage.removeItem(key)
  }
  const userid = window.sessionStorage.getItem('samsat-user')
  const token = window.sessionStorage.getItem('samsat-access-token')

  if (userid && token) return

  window.sessionStorage.removeItem('samsat-user')
  window.sessionStorage.removeItem('samsat-access-token')
  window.sessionStorage.removeItem('samsat-token-type')
  window.sessionStorage.removeItem('samsat-access')

  for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
    const key = window.localStorage.key(i)
    if (key && key.startsWith('masterwp:saved-nopols')) {
      window.localStorage.removeItem(key)
    }
  }
}

cleanupAuthScopedStorage()
void preloadInfoPemdaStorage()

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={appRouter} />
  </StrictMode>,
)

