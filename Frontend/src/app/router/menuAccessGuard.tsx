import type { ReactNode } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { getStoredAccess, isAppUserSuperadmin, isPoliceRole, normalizeGroupCode, normalizeMenuPath } from '../../shared/auth/access'

export const RequireMenuAccess = ({
  children,
}: {
  children: ReactNode
}) => {
  const location = useLocation()
  const navigate = useNavigate()

  const access = getStoredAccess()
  const groupCode = normalizeGroupCode(access?.kdgroup)
  const requested = normalizeMenuPath(location.pathname)
  const currentPath = isPoliceRole(groupCode)
    ? requested.replace('/kendaraan/kendaraan-mutasi-keluar-kepolisian/', '/kendaraan/kendaraan-mutasi-keluar/')
    : requested

  const decision = (() => {
    if (currentPath.startsWith('/menu/placeholder/')) return { allowed: true, reason: '' }
    if (groupCode === 'DEALER' && currentPath.startsWith('/transaksi/transaksi-hitung/')) {
      return { allowed: false, reason: 'Dealer hanya dapat mencari kendaraan.' }
    }
    const usersPath = '/manajemen-user/daftar-user'
    const userPage = currentPath === usersPath || currentPath.startsWith(usersPath + '/')
    if (userPage && !isAppUserSuperadmin(groupCode)) {
      if (currentPath !== usersPath) {
        return { allowed: false, reason: 'Akun hanya dapat dilihat.' }
      }
    }
    if (/^\/setoran\/setoran-pajak\/(tambah|form-setoran-pajak-(edit|tambah-detail))(\/|$)/.test(currentPath)
      && !['ADMINUPT', 'PENERIMAAN', 'BAPENDA', 'ADMINISTRATOR'].includes(groupCode)) {
      return { allowed: false, reason: 'Anda tidak dapat mengubah setoran pajak.' }
    }
    if (currentPath.startsWith('/transaksi/transaksi-pendataan/proses/') && groupCode === 'PENETAPAN') {
      return { allowed: false, reason: 'Pendataan hanya dapat dilihat.' }
    }

    const allowedPathsRaw = access?.allowedPaths

    if (allowedPathsRaw === undefined || access === null) {
      if (currentPath === '/homepage/dashboard') return { allowed: true, reason: '' }
      return { allowed: false, reason: 'Hak akses sedang dimuat. Silakan coba lagi.' }
    }

    const allowedPaths = allowedPathsRaw.map(normalizeMenuPath).filter(Boolean)

    if (currentPath.startsWith('/manajemen-user') && !userPage && !isAppUserSuperadmin(groupCode)) {
      return { allowed: false, reason: 'Halaman ini hanya untuk Administrator.' }
    }

    if (allowedPaths.length === 0) {
      if (currentPath === '/homepage/dashboard') return { allowed: true, reason: '' }
      return { allowed: false, reason: 'Hak akses belum tersedia untuk menu ini.' }
    }

    const isAllowed = allowedPaths.some((pattern) => {
      if (!pattern) return false
      return matchPath({ path: pattern, end: false }, currentPath) !== null
    })

    if (!isAllowed) {
      return { allowed: false, reason: 'Anda tidak memiliki hak akses ke menu ini.' }
    }

    return { allowed: true, reason: '' }
  })()

  if (decision.allowed) return children

  return (
    <div className="p-6">
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-6 py-5">
        <div className="text-sm font-bold text-rose-700">Akses ditolak</div>
        <div className="mt-1 text-xs text-rose-600">{decision.reason}</div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-3 py-2 rounded-md text-xs font-bold bg-white border border-rose-200 text-rose-700 hover:bg-rose-100"
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={() => navigate('/homepage/dashboard', { replace: true, state: { from: location } })}
            className="px-3 py-2 rounded-md text-xs font-bold bg-rose-600 text-white hover:bg-rose-700"
          >
            Ke Dashboard
          </button>
        </div>
      </div>
    </div>
  )
}
