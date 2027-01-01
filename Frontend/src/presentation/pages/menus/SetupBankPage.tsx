import { Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { masterBankApi, MASTERBANK_API_BASE_URL } from '../../../Api/masterbank'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ModuleColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type ModuleConfig = {
  columns: ModuleColumn[]
  data: Array<Record<string, string | number>>
}

type BankApiItem = {
  idbank?: number
  kodebank?: string
  namabank?: string
  akronimbank?: string | null
  cabangbank?: string | null
  alamatbank?: string | null
  status?: string | number | null
  created_at?: string
  updated_at?: string
  created_by?: string | null
  updated_by?: string | null
}

const fetchData = (signal?: AbortSignal) => masterBankApi.list({ signal })

const title = 'Data Bank'
const apiBaseUrl = `${MASTERBANK_API_BASE_URL}/`

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'id', label: 'No', align: 'center' },
    { key: 'kode', label: 'Kode Bank' },
    { key: 'nama', label: 'Nama Bank' },
    { key: 'akronim', label: 'Akronim' },
    { key: 'cabang', label: 'Cabang' },
    { key: 'alamat', label: 'Alamat' },
    { key: 'status', label: 'Status', align: 'center' },
  ],
  data: [],
}

const formatStatus = (value?: string | number | null) => {
  if (value === '1' || value === 1) return 'Aktif'
  if (value === '0' || value === 0) return 'Non Aktif'
  return value ? String(value) : ''
}

const normalizeApiConfig = (payload: unknown): ModuleConfig | null => {
  if (!Array.isArray(payload)) {
    return null
  }

  const data = (payload as BankApiItem[]).map((item) => ({
    id: item.idbank ?? '',
    kode: item.kodebank ?? '',
    nama: item.namabank ?? '',
    akronim: item.akronimbank ?? '',
    cabang: item.cabangbank ?? '',
    alamat: item.alamatbank ?? '',
    status: formatStatus(item.status),
  }))

  return {
    columns: fallbackConfig.columns,
    data,
  }
}

type FormState = {
  kodebank: string
  namabank: string
  akronimbank: string
  cabangbank: string
  alamatbank: string
  status: string
}

const buildFormState = (item?: BankApiItem | null): FormState => ({
  kodebank: item?.kodebank?.trim() ?? '',
  namabank: item?.namabank ?? '',
  akronimbank: item?.akronimbank ?? '',
  cabangbank: item?.cabangbank ?? '',
  alamatbank: item?.alamatbank ?? '',
  status:
    item?.status !== undefined && item?.status !== null ? String(item.status) : '1',
})

export const SetupBankPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'kode',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig>(fallbackConfig)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [apiItems, setApiItems] = useState<BankApiItem[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const searchFieldOptions = useMemo(() => {
    const options = fallbackConfig.columns.map((col) => ({
      label: col.label,
      key: col.key,
    }))
    return [{ label: 'Semua', key: 'all' }, ...options]
  }, [])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()
    const load = async () => {
      try {
        const data = await fetchData(controller.signal)
        if (!isMounted) return
        setModuleConfig(normalizeApiConfig(data) ?? fallbackConfig)
        setApiItems(data)
      } catch (error) {
        if (!isMounted) return
        setLoadError(error instanceof Error ? error.message : 'Gagal memuat data bank.')
        setModuleConfig(fallbackConfig)
        setApiItems([])
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    void load()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [])

  const [dataList, setDataList] = useState(moduleConfig.data)

  useEffect(() => {
    setDataList(moduleConfig.data)
    setCurrentPage(1)
  }, [moduleConfig.data])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList]
    if (sortConfig.key) {
      sortedItems.sort((a, b) => {
        const sortKey = sortConfig.key
        const left = a[sortKey]
        const right = b[sortKey]
        if (left === right) return 0
        if (left === undefined) return 1
        if (right === undefined) return -1
        return left < right
          ? sortConfig.direction === 'asc'
            ? -1
            : 1
          : sortConfig.direction === 'asc'
            ? 1
            : -1
      })
    }

    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return sortedItems
    }

    return sortedItems.filter((item) => {
      if (searchField !== 'all') {
        const fieldValue = item[searchField]
        if (fieldValue === undefined || fieldValue === null) {
          return false
        }
        const text = String(fieldValue).toLowerCase()
        return matchExact ? text === query : text.includes(query)
      }

      return Object.values(item).some((value) => {
        const text = String(value).toLowerCase()
        return matchExact ? text === query : text.includes(query)
      })
    })
  }, [dataList, sortConfig, searchQuery, searchField, matchExact])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.ceil(filteredData.length / itemsPerPage)

  const visiblePages = useMemo(() => {
    const maxVisible = 3
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1)
    }
    const start = Math.min(
      Math.max(1, currentPage - 1),
      totalPages - (maxVisible - 1),
    )
    return Array.from({ length: maxVisible }, (_, idx) => start + idx)
  }, [currentPage, totalPages])

  const isEditing = editingId !== null

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    setModuleConfig(fallbackConfig)
    setApiItems([])
    try {
      const data = await fetchData()
      setModuleConfig(normalizeApiConfig(data) ?? fallbackConfig)
      setApiItems(data)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data bank.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAdd = () => {
    setEditingId(null)
    setFormState(buildFormState())
    setSubmitError(null)
    setViewMode('form')
  }

  const handleEdit = (rowId: string) => {
    const numericId = Number(rowId)
    const item = apiItems.find((entry) => entry.idbank === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const numericId = Number(rowId)
    if (Number.isNaN(numericId)) return
    if (!window.confirm('Hapus data bank ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(joinUrl(apiBaseUrl, String(numericId)), {
        method: 'DELETE',
      })
      await loadData()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menghapus data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const payload = {
        kodebank: formState.kodebank.trim(),
        namabank: formState.namabank.trim(),
        akronimbank: formState.akronimbank.trim(),
        cabangbank: formState.cabangbank.trim(),
        alamatbank: formState.alamatbank.trim(),
        status: formState.status,
      }

      if (isEditing && editingId !== null) {
        await apiFetchJson<void>(joinUrl(apiBaseUrl, String(editingId)), {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetchJson<void>(apiBaseUrl, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      await loadData()
      setViewMode('list')
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menyimpan data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (viewMode === 'form') {
    return (
      <div className="space-y-6">
        <SectionCard
          title={isEditing ? 'Edit bank' : 'Tambah bank'}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="bank-0" className="block text-sm font-semibold text-gray-500 mb-1">
                  Kode Bank
                </label>
                <input
                  id="bank-0"
                  type="text"
                  required maxLength={5}
                  value={formState.kodebank}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      kodebank: event.target.value,
                    }))
                  }
                  disabled={isEditing}
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  } ${isEditing ? 'opacity-60' : ''}`}
                  placeholder="Masukkan kode bank"
                />
              </div>
              <div>
                <label htmlFor="bank-1" className="block text-sm font-semibold text-gray-500 mb-1">
                  Nama Bank
                </label>
                <input
                  id="bank-1"
                  type="text"
                  required maxLength={30}
                  value={formState.namabank}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      namabank: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama bank"
                />
              </div>
              <div>
                <label htmlFor="bank-2" className="block text-sm font-semibold text-gray-500 mb-1">
                  Akronim Bank
                </label>
                <input
                  id="bank-2"
                  type="text"
                  maxLength={20}
                  value={formState.akronimbank}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      akronimbank: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan akronim bank"
                />
              </div>
              <div>
                <label htmlFor="bank-3" className="block text-sm font-semibold text-gray-500 mb-1">
                  Cabang
                </label>
                <input
                  id="bank-3"
                  type="text"
                  required maxLength={50}
                  value={formState.cabangbank}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      cabangbank: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan cabang bank"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="bank-4" className="block text-sm font-semibold text-gray-500 mb-1">
                  Alamat Bank
                </label>
                <input
                  id="bank-4"
                  type="text"
                  maxLength={5}
                  value={formState.alamatbank}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      alamatbank: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan alamat bank"
                />
              </div>
              <div>
                <label htmlFor="bank-5" className="block text-sm font-semibold text-gray-500 mb-1">
                  Status
                </label>
                <select
                  id="bank-5"
                  value={formState.status}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, status: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="1">Aktif</option>
                  <option value="0">Non Aktif</option>
                </select>
              </div>
            </div>
            {submitError ? (
              <div className="text-sm text-red-500 font-semibold">{submitError}</div>
            ) : null}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="px-4 py-2 font-bold text-gray-500 hover:bg-gray-100 rounded-md transition-colors"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-70"
              >
                <Save size={16} /> {isSubmitting ? 'Menyimpan...' : 'Simpan Data'}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            aria-label="Kolom pencarian bank"
            value={searchField}
            onChange={(event) => setSearchField(event.target.value)}
            className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-gray-50 border-gray-300 text-gray-700'
            }`}
          >
            {searchFieldOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              aria-label="Cari bank"
              placeholder="Cari bank"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setCurrentPage(1)
              }}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>
          <button
            aria-label="Filter bank"
            className={`p-2 border rounded-md ${
              isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
          >
            <Filter size={18} />
          </button>
          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? 'text-slate-300' : 'text-gray-500'
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => setMatchExact(event.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            Match
          </label>
        </div>
        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={16} /> Tambah Data
        </button>
      </div>

      {loadError ? <p role="alert" className="text-sm text-red-500">Gagal memuat data: {loadError}</p> : null}
      {submitError ? <p role="alert" className="text-sm text-red-500">{submitError}</p> : null}

      <SectionCard
        title={`Daftar ${title}`}
        subtitle="Kelola informasi dan status bank"
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isDarkMode ? 'text-gray-400' : 'text-gray-500'
            }`}
          >
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah bank per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value))
                setCurrentPage(1)
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-700 border-slate-600 text-white'
                  : 'bg-white border-gray-300 text-gray-700'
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
                {moduleConfig.columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === 'center' ? 'text-center' : ''}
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
              {currentItems.length === 0 ? (
                <tr>
                  <td colSpan={moduleConfig.columns.length + 1} className="px-6 py-4 text-center text-sm text-gray-500">
                    {isLoading ? 'Memuat data bank...' : loadError ? 'Data gagal dimuat.' : 'Tidak ada data bank.'}
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item, idx) => {
                const rowId = String(item.id ?? '')
                return (
                  <tr
                    key={String(item.id ?? `${item.kode}-${idx}`)}
                    className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                  >
                    {moduleConfig.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-6 py-4 ${
                          col.align === 'center' ? 'text-center' : ''
                        } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                      >
                        {col.key === 'status' ? (
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                              String(item.status).toLowerCase() === 'aktif'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {String(item.status ?? '')}
                          </span>
                        ) : (
                          <span
                            className={
                              col.font === 'bold'
                                ? 'font-bold text-gray-800 dark:text-white'
                                : col.font === 'mono'
                                  ? 'font-mono text-blue-600'
                                  : ''
                            }
                          >
                            {col.key === 'id'
                              ? indexOfFirstItem + idx + 1
                              : String(item[col.key] ?? '')}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-1">
                        <button
                          onClick={() => handleEdit(rowId)}
                          disabled={!rowId || isSubmitting}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-amber-400 hover:bg-amber-400/10'
                              : 'text-black-600 hover:bg-black-50'
                          } disabled:opacity-60`}
                          title="Edit Data"
                        >
                          <Edit size={18} className="group-hover:scale-110 transition-transform" />
                        </button>
                        <button
                          onClick={() => handleDelete(rowId)}
                          disabled={!rowId || isSubmitting}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-red-400 hover:bg-red-400/10'
                              : 'text-red-600 hover:bg-red-50'
                          } disabled:opacity-60`}
                          title="Hapus Data"
                        >
                          <Trash2
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? 'border-slate-700' : 'border-gray-100'
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{' '}
            {Math.min(indexOfLastItem, filteredData.length)} dari {filteredData.length} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            {visiblePages.map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDarkMode
                      ? 'border-slate-600 text-gray-300'
                      : 'border-gray-300 text-gray-600'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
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
