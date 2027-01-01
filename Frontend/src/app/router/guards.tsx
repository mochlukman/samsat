import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { isAppUserLoggedIn } from '../../Api/appuser'

export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const location = useLocation()

  if (!isAppUserLoggedIn()) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}

export const RedirectIfAuthenticated = ({ children }: { children: ReactNode }) => {
  if (isAppUserLoggedIn()) {
    return <Navigate to="/homepage/dashboard" replace />
  }

  return children
}

