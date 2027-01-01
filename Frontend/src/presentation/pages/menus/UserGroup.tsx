import { Edit, Filter, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { AppGroupUserRead } from '../../../Api/appgroupuser'
import { appGroupUserApi } from '../../../Api/appgroupuser'
import { appOtorApi } from '../../../Api/appotor'
import type { ApiError } from '../../../Api/http'
import { appUserApi, getStoredAuth } from '../../../Api/appuser'
import { AppDialog, SavingOverlay, SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type GroupRow = {
  groupId: string
  namaGroup: string
  keterangan: string
  tambah: boolean
  edit: boolean
  hapus: boolean
  lihat: boolean
  raw: AppGroupUserRead
}

const toString = (value: unknown) => String(value ?? '').trim()

const toBool = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    return v === '1' || v === 'y' || v === 'yes' || v === 'true' || v === 't'
  }
  return false
}

const toGroupId = (item: AppGroupUserRead) =>
  toString(item.kdgroup ?? item.idgroup ?? (item as unknown as { id?: unknown }).id)

const toGroupName = (item: AppGroupUserRead) => toString(item.nmgroup ?? (item as unknown as { nama?: unknown }).nama)

const deleteInUseMessage = 'data tidak bisa dihapus karena sudah di gunakan pada hak akses dan user aplikasi'

const getDeleteGroupUserErrorMessage = (error: unknown) => {
  const apiError = error as Partial<ApiError> | null
  const status = typeof apiError?.status === 'number' ? apiError.status : undefined

  const candidates: string[] = []
  if (error instanceof Error) candidates.push(error.message)

  const body = apiError && 'body' in apiError ? (apiError as { body?: unknown }).body : undefined
  if (typeof body === 'string') candidates.push(body)
  if (typeof body === 'object' && body !== null) {
    const record = body as Record<string, unknown>
    if (typeof record.message === 'string') candidates.push(record.message)
    if (typeof record.detail === 'string') candidates.push(record.detail)
    try {
      candidates.push(JSON.stringify(body))
    } catch {
      // ignore
    }
  }

  const haystack = candidates.join(' ').toLowerCase()
  const looksLikeInUse =
    haystack.includes('foreign key') ||
    haystack.includes('constraint') ||
    haystack.includes('integrity') ||
    haystack.includes('violat') ||
    haystack.includes('referenc') ||
    haystack.includes('cannot delete') ||
    haystack.includes('still') ||
    haystack.includes('used') ||
    haystack.includes('dipakai') ||
    haystack.includes('digunakan') ||
    haystack.includes('hak akses') ||
    haystack.includes('user aplikasi')

  if (looksLikeInUse && (status === undefined || status === 400 || status === 409 || status === 422 || status === 500)) {
    return deleteInUseMessage
  }

  return error instanceof Error ? error.message : 'Gagal menghapus data.'
}

const PermBadge = ({ label, enabled, isDarkMode }: { label: string; enabled: boolean; isDarkMode: boolean }) => (
  <span
    className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold ${
      enabled
        ? isDarkMode
          ? 'bg-emerald-500/20 text-emerald-200'
          : 'bg-emerald-100 text-emerald-700'
        : isDarkMode
          ? 'bg-slate-700 text-slate-300'
          : 'bg-slate-100 text-slate-600'
    }`}
  >
    {label}
  </span>
)

export const UserGroup = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'groupId',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState<'all' | 'groupId' | 'namaGroup'>('all')

  const [rows, setRows] = useState<GroupRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<GroupRow | null>(null)

  const skeletonClass = isDarkMode ? 'bg-slate-700/70' : 'bg-slate-200'

  const loadData = useCallback(async () => {
    const auth = getStoredAuth()
    if (!auth) {
      setRows([])
      return
    }

    setLoading(true)
    setError(null)
    try {
      const query = searchQuery.trim()
      const groupSearchKey =
        searchField === 'groupId'
          ? 'kdgroup'
          : searchField === 'namaGroup'
            ? 'nmgroup'
            : null

      const data = await appGroupUserApi.list(
        auth,
        query && groupSearchKey ? { search_key: groupSearchKey, search_value: query, is_match: false } : undefined,
      )
      const mapped: GroupRow[] = data
        .map((item) => ({
          groupId: toGroupId(item),
          namaGroup: toGroupName(item),
          keterangan: toString(item.ket ?? item.keterangan ?? ''),
          tambah: toBool(item.stinsert ?? item.tambah),
          edit: toBool(item.stupdate ?? item.edit),
          hapus: toBool(item.stdelete ?? item.hapus),
          lihat: toBool(item.stview ?? item.lihat),
          raw: item,
        }))
        .filter((row) => row.groupId !== '' || row.namaGroup !== '')
      setRows(mapped)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Gagal memuat data group.'
      setRows([])
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [searchField, searchQuery])

  useEffect(() => {
    const delayMs = searchQuery.trim() ? 350 : 0
    const handle = window.setTimeout(() => void loadData(), delayMs)
    return () => window.clearTimeout(handle)
  }, [loadData, searchQuery])

  useEffect(() => {
    if (!notice) return
    const handle = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(handle)
  }, [notice])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc'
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

    return sorted.filter((row) => row.groupId.toLowerCase().includes(query) || row.namaGroup.toLowerCase().includes(query))
  }, [rows, searchQuery, searchField, sortConfig])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage))
  const safePage = Math.min(currentPage, totalPages)
  const indexOfLastItem = safePage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredRows.slice(indexOfFirstItem, indexOfLastItem)

  useEffect(() => {
    setCurrentPage(1)
  }, [itemsPerPage, searchQuery, searchField])

  const handleDelete = async (row: GroupRow) => {
    const auth = getStoredAuth()
    if (!auth) {
      setError(null)
      setNotice({ type: 'error', message: 'Belum login (token tidak ditemukan).' })
      return
    }

    setLoading(true)
    setError(null)
    try {
      const dependencyChecks = await Promise.allSettled([
        appOtorApi.bulkByKdgroup(auth, row.groupId),
        appUserApi.list(auth, { search_key: 'kdgroup', search_value: row.groupId, is_match: true }),
      ])

      const otorDependency = dependencyChecks[0]
      const userDependency = dependencyChecks[1]

      const hasHakAkses =
        otorDependency.status === 'fulfilled' &&
        Array.isArray(otorDependency.value) &&
        otorDependency.value.length > 0

      const hasUserAplikasi =
        userDependency.status === 'fulfilled' &&
        Array.isArray(userDependency.value) &&
        userDependency.value.some((user) => toString(user.kdgroup) === row.groupId)

      if (hasHakAkses || hasUserAplikasi) {
        setNotice({ type: 'error', message: deleteInUseMessage })
        return
      }

      await appGroupUserApi.remove(auth, row.groupId)
      await loadData()
      setNotice({ type: 'success', message: `Group "${row.groupId}" berhasil dihapus.` })
    } catch (e) {
      const message = getDeleteGroupUserErrorMessage(e)
      setError(null)
      setNotice({ type: 'error', message })
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    { key: 'groupId', label: 'Group ID' },
    { key: 'namaGroup', label: 'Nama Group User' },
    { key: 'akses', label: 'Akses/wewenang' },
    { key: 'keterangan', label: 'Keterangan' },
  ]

  return (
    <div className="space-y-6">
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses..." />

      <AppDialog
        open={confirmDelete !== null}
        isDarkMode={isDarkMode}
        title="Konfirmasi Hapus"
        message={`Hapus group "${confirmDelete?.groupId ?? ''}"?`}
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
            <option value="groupId">Group ID</option>
            <option value="namaGroup">Nama Group</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Cari group..."
            aria-label="Cari grup"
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

        <button
          onClick={() => navigate('/manajemen-user/group-user/tambah')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-60"
          disabled={loading}
        >
          <Plus size={16} /> Tambah Group
        </button>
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
        title="Group User"
        subtitle="Data group user diambil dari database / API"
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
                      <div className="flex flex-wrap gap-1">
                        <div className={`h-5 w-14 rounded-full ${skeletonClass}`} />
                        <div className={`h-5 w-14 rounded-full ${skeletonClass}`} />
                        <div className={`h-5 w-14 rounded-full ${skeletonClass}`} />
                        <div className={`h-5 w-14 rounded-full ${skeletonClass}`} />
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className={`h-3 w-48 rounded ${skeletonClass}`} />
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
                      key={`${row.groupId}:${row.namaGroup}`}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-mono`}>
                        {row.groupId}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.namaGroup}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          <PermBadge label="Lihat" enabled={row.lihat} isDarkMode={isDarkMode} />
                          <PermBadge label="Tambah" enabled={row.tambah} isDarkMode={isDarkMode} />
                          <PermBadge label="Edit" enabled={row.edit} isDarkMode={isDarkMode} />
                          <PermBadge label="Hapus" enabled={row.hapus} isDarkMode={isDarkMode} />
                        </div>
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        {row.keterangan || '-'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode ? 'text-amber-400 hover:bg-amber-400/10' : 'text-black-600 hover:bg-black-50'
                            }`}
                            title="Edit"
                            onClick={() => navigate(`/manajemen-user/group-user/edit/${encodeURIComponent(row.groupId)}`)}
                            disabled={loading}
                          >
                            <Edit size={16} />
                          </button>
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
                        </div>
                      </td>
                    </tr>
                  ))
                : null}

              {!loading && currentItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className={`px-6 py-10 text-center text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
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
