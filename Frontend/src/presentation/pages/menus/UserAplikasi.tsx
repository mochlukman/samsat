import { getStoredAccess, isAppUserSuperadmin } from '../../../shared/auth/access'
import { Edit, Filter, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { appGroupUserApi } from '../../../Api/appgroupuser'
import type { MasterUptRead } from '../../../Api/masterupt'
import { masterUptApi } from '../../../Api/masterupt'
import type { AppUserRead } from '../../../Api/appuser'
import { appUserApi, getStoredAuth } from '../../../Api/appuser'
import { AppDialog, SavingOverlay, SectionCard, SortableHeader, StatusBadge } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type UserRow = {
  userid: string
  namaUser: string
  kdgroup: string
  groupName: string
  unitLabel: string
  expiredLabel: string
  statusLabel: string
  raw: AppUserRead
}

const toString = (value: unknown) => String(value ?? '').trim()

const formatPrettyDate = (value: unknown) => {
  const raw = toString(value)
  if (!raw) return '-'

  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
  const date = match ? new Date(`${match[1]}T00:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return raw

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

const toStatusLabel = (user: Record<string, unknown>) => {
  const direct = user.status ?? user.aktif ?? user.is_active ?? user.active
  if (typeof direct === 'boolean') return direct ? 'Aktif' : 'Non Aktif'
  if (typeof direct === 'number') return direct === 1 ? 'Aktif' : 'Non Aktif'
  if (typeof direct === 'string') {
    const s = direct.toLowerCase()
    if (s.trim() === '1') return 'Aktif'
    if (s.trim() === '0') return 'Non Aktif'
    if (s.includes('non')) return 'Non Aktif'
    if (s.includes('aktif')) return 'Aktif'
  }

  const kdtahap = user.kdtahap
  if (typeof kdtahap === 'string') {
    const v = kdtahap.trim().toLowerCase()
    if (v === '1') return 'Aktif'
    if (v === '0') return 'Non Aktif'
    if (v === 'a' || v === 'aktif') return 'Aktif'
    if (v === 'n' || v.includes('non')) return 'Non Aktif'
  }

  return 'Aktif'
}

const toExpiredLabel = (user: Record<string, unknown>) => {
  const value =
    user.masaaktif ??
    user.expired ??
    user.expired_at ??
    user.tgl_expired ??
    user.tglakhir ??
    user.berlaku_sd ??
    user.berlaku_sampai ??
    ''
  return formatPrettyDate(value)
}

const toUptLabel = (upt: MasterUptRead) => {
  const kdupt = toString(upt.kdupt)
  const nmupt = toString(upt.nmupt)
  if (kdupt && nmupt) return `${kdupt} - ${nmupt}`
  return nmupt || kdupt || String(upt.idupt)
}

export const UserAplikasi = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const group = getStoredAccess()?.kdgroup
  const superadmin = isAppUserSuperadmin(group)

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'userid',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState<'all' | 'userid' | 'namaUser' | 'groupName'>('all')

  const [rows, setRows] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<UserRow | null>(null)
  const [uptNameById, setUptNameById] = useState<Record<string, string>>({})

  const skeletonClass = isDarkMode ? 'bg-slate-700/70' : 'bg-slate-200'

  const loadData = async () => {
    const auth = getStoredAuth()
    if (!auth) {
      setRows([])
      return
    }

    setLoading(true)
    setError(null)
    try {
      const query = searchQuery.trim()
      const userSearchKey =
        searchField === 'userid'
          ? 'userid'
          : searchField === 'namaUser'
            ? 'nama'
            : searchField === 'groupName'
              ? 'kdgroup'
              : null

      const [groupData, users] = await Promise.all([
        superadmin
          ? appGroupUserApi.list(auth)
          : appGroupUserApi.getById(auth, group ?? '').then((ownGroup) => [ownGroup]),
        appUserApi.list(
          auth,
          query && userSearchKey ? { search_key: userSearchKey, search_value: query, is_match: false } : undefined,
        ),
      ])

      const groupNameMap = new Map<string, string>()
      groupData.forEach((g) => {
        const id = toString(g.kdgroup ?? '')
        const name = toString(g.nmgroup ?? '')
        if (id) groupNameMap.set(id, name || id)
      })

      const iduptIds = Array.from(
        new Set(
          users
            .map((u) => (typeof u.idupt === 'number' ? u.idupt : null))
            .filter((v): v is number => typeof v === 'number' && Number.isFinite(v)),
        ),
      )

      const existingMap = { ...uptNameById }
      const missingIds = iduptIds.filter((id) => !(String(id) in existingMap))
      if (missingIds.length > 0) {
        const results = await Promise.allSettled(
          missingIds.map((id) => masterUptApi.getById(auth, id)),
        )
        const nextMap: Record<string, string> = {}
        results.forEach((res) => {
          if (res.status !== 'fulfilled') return
          nextMap[String(res.value.idupt)] = toUptLabel(res.value)
        })
        if (Object.keys(nextMap).length > 0) {
          Object.assign(existingMap, nextMap)
          setUptNameById((prev) => ({ ...prev, ...nextMap }))
        }
      }

      const mapped: UserRow[] = users.map((u) => {
        const kdgroup = toString(u.kdgroup ?? '')
        const namaUser = toString(u.nama ?? u['nama_user'] ?? '')
        const groupName = groupNameMap.get(kdgroup) ?? kdgroup
        const iduptKey = typeof u.idupt === 'number' ? String(u.idupt) : ''
        const unitLabel =
          (iduptKey && existingMap[iduptKey]) ||
          toString(u.nmkabkota ?? u['unit'] ?? '') ||
          (iduptKey ? `UPT (${iduptKey})` : '-') 
        const expiredLabel = toExpiredLabel(u as unknown as Record<string, unknown>)
        const statusLabel = toStatusLabel(u as unknown as Record<string, unknown>)
        return {
          userid: toString(u.userid),
          namaUser: namaUser || '-',
          kdgroup,
          groupName: groupName || '-',
          unitLabel,
          expiredLabel,
          statusLabel,
          raw: u,
        }
      })
      setRows(mapped)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Gagal memuat data user.'
      setRows([])
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const delayMs = searchQuery.trim() ? 350 : 0
    const handle = window.setTimeout(() => void loadData(), delayMs)
    return () => window.clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchField, searchQuery])

  useEffect(() => {
    if (!notice) return
    const handle = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(handle)
  }, [notice])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const sorted = [...rows].sort((a, b) => {
      const left = (a as unknown as Record<string, string>)[sortConfig.key] ?? ''
      const right = (b as unknown as Record<string, string>)[sortConfig.key] ?? ''
      const cmp = String(left).localeCompare(String(right), 'id-ID', { numeric: true, sensitivity: 'base' })
      return sortConfig.direction === 'asc' ? cmp : -cmp
    })

    if (!query || searchField !== 'all') return sorted

    return sorted.filter((row) => {
      const q = query
      return (
        row.userid.toLowerCase().includes(q) ||
        row.namaUser.toLowerCase().includes(q) ||
        row.groupName.toLowerCase().includes(q)
      )
    })
  }, [rows, searchField, searchQuery, sortConfig])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage))
  const safePage = Math.min(currentPage, totalPages)
  const indexOfLastItem = safePage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredRows.slice(indexOfFirstItem, indexOfLastItem)

  useEffect(() => {
    setCurrentPage(1)
  }, [itemsPerPage, searchQuery, searchField])

  const handleDelete = async (row: UserRow) => {
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      setNotice({ type: 'error', message: 'Belum login (token tidak ditemukan).' })
      return
    }

    setLoading(true)
    setError(null)
    try {
      await appUserApi.remove(auth, row.userid)
      await loadData()
      setNotice({ type: 'success', message: `User "${row.userid}" berhasil dihapus.` })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Gagal menghapus data.'
      setError(message)
      setNotice({ type: 'error', message })
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    { key: 'userid', label: 'User ID' },
    { key: 'namaUser', label: 'Nama User' },
    { key: 'groupName', label: 'Group User' },
    { key: 'unitLabel', label: 'Unit (SKPD/UPT)' },
    { key: 'expiredLabel', label: 'Expired' },
    { key: 'statusLabel', label: 'Status' },
  ]

  return (
    <div className="space-y-6">
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses..." />

      <AppDialog
        open={confirmDelete !== null}
        isDarkMode={isDarkMode}
        title="Konfirmasi Hapus"
        message={`Hapus user "${confirmDelete?.userid ?? ''}"?`}
        variant="warning"
        confirmText="Hapus"
        cancelText="Batal"
        showCancel
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void handleDelete(confirmDelete)
          setConfirmDelete(null)
        }}
      />

      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(e) => setSearchField(e.target.value as typeof searchField)}
            className={`px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-700'
            }`}
          >
            <option value="all">Semua</option>
            <option value="userid">User ID</option>
            <option value="namaUser">Nama User</option>
            <option value="groupName">Group User</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Cari user..."
            aria-label="Cari pengguna"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>

          <button
            type="button"
            className={`p-2 border rounded-md ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}
            title="Filter (coming soon)"
          >
            <Filter size={18} />
          </button>
        </div>

        {superadmin && (
          <button
            onClick={() => navigate('/manajemen-user/daftar-user/tambah')}
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-60"
            disabled={loading}
          >
            <Plus size={16} /> Tambah User
          </button>
        )}
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>
      ) : null}

      {notice ? (
        <div
          className={`rounded-md border px-4 py-3 text-xs ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <SectionCard
        title="User Aplikasi"
        subtitle="Daftar user aplikasi yang memiliki akses ke sistem."
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className={`border rounded p-1 text-xs outline-none ${
                isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300'
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr>
                {columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {loading ? (
                Array.from({ length: Math.min(itemsPerPage, 10) }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className={`h-3 w-24 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-3 w-48 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-3 w-32 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-3 w-40 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-3 w-24 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-6 w-16 rounded ${skeletonClass}`} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <div className={`h-8 w-8 rounded-lg ${skeletonClass}`} />
                        <div className={`h-8 w-8 rounded-lg ${skeletonClass}`} />
                      </div>
                    </td>
                  </tr>
                ))
              ) : null}

              {!loading
                ? currentItems.map((row) => (
                    <tr
                      key={row.userid}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      <td className={`px-6 py-4 text-xs font-mono ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.userid}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.namaUser}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.groupName}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.unitLabel}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.expiredLabel}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <StatusBadge status={row.statusLabel} isDarkMode={isDarkMode} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          {superadmin && <button
                            type="button"
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode ? 'text-amber-400 hover:bg-amber-400/10' : 'text-black-600 hover:bg-black-50'
                            }`}
                            title="Edit"
                            onClick={() => navigate(`/manajemen-user/daftar-user/edit/${encodeURIComponent(row.userid)}`)}
                            disabled={loading}
                          >
                            <Edit size={16} />
                          </button>}
                          {superadmin && (
                            <button
                              type="button"
                              className={`p-2 rounded-lg transition-all duration-200 group ${
                                isDarkMode ? 'text-red-400 hover:bg-red-400/10' : 'text-red-600 hover:bg-red-50'
                              }`}
                              title="Hapus"
                              onClick={() => setConfirmDelete(row)}
                              disabled={loading}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                : null}

              {!loading && currentItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className={`px-6 py-10 text-center text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    Tidak ada data.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex flex-col sm:flex-row justify-between items-center gap-2 ${
            isDarkMode ? 'border-slate-700' : 'border-gray-100'
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} - {Math.min(indexOfLastItem, filteredRows.length)} dari{' '}
            {filteredRows.length} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
