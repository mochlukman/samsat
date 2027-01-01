import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { preloadInfoPemdaStorage } from '../Api/infopemda'
import { appRouter } from './router'
import '../index.css'

const cleanupAuthScopedStorage = () => {
  if (typeof window === 'undefined') return

  const userid = window.localStorage.getItem('samsat-user')
  const token = window.localStorage.getItem('samsat-access-token')

  if (userid && token) return

  window.localStorage.removeItem('samsat-user')
  window.localStorage.removeItem('samsat-access-token')
  window.localStorage.removeItem('samsat-token-type')
  window.localStorage.removeItem('samsat-access')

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
