import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

export const LandingLayout = () => {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = (pathname === '/login' ? 'Masuk pegawai' : 'Layanan pajak kendaraan') + ' | e-SAMSAT'
  }, [pathname])
  return <Outlet />
}
