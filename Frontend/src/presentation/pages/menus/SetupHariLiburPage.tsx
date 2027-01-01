import { Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiV1Url } from '../../../Api/api'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { apiFetchJson } from '../../../Api/http'
import { masterLiburApi, type MasterLibur, type MasterLiburCreateRequest } from '../../../Api/masterlibur'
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

type MasterLiburApiItem = MasterLibur

type InfoPemdaItem = {
  propid?: number | string | null
  paramvalue?: string | null
  paramnumvalue?: number | string | null
}

type KabKotaApiItem = MasterKabKota

const title = 'Data Hari Libur'
const infoPemdaApiUrl = apiV1Url('infopemda/propid')

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'idkabkota', label: 'Nama Kab/Kota' },
    { key: 'level', label: 'Level', align: 'center' },
    { key: 'tanggal', label: 'Tanggal' },
    { key: 'namalibur', label: 'Nama Libur' },
    { key: 'keterangan', label: 'Keterangan' },
  ],
  data: [],
}

const formatDateDisplay = (value?: string | null) => {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return value
  const [, year, month, day] = match
  return `${day}/${month}/${year}`
}

const normalizeApiConfig = (
  payload: unknown,
  kabKotaById: Map<string, string>,
): ModuleConfig | null => {
  if (!Array.isArray(payload)) {
    return null
  }

  const data = (payload as MasterLiburApiItem[]).map((item) => ({
    idlibur: item.idlibur ?? '',
    idkabkota:
      item.idkabkota !== null && item.idkabkota !== undefined
        ? kabKotaById.get(String(item.idkabkota)) ?? String(item.idkabkota)
        : '',
    level: item.level ?? '',
    tanggal: formatDateDisplay(item.tanggal ?? ''),
    namalibur: item.namalibur ?? '',
    keterangan: item.keterangan ?? '',
  }))

  return {
    columns: fallbackConfig.columns,
    data,
  }
}

type FormState = {
  idkabkota: string
  level: string
  tanggal: string
  namalibur: string
  keterangan: string
}

const buildFormState = (item?: MasterLiburApiItem | null): FormState => ({
  idkabkota:
    item?.idkabkota !== null && item?.idkabkota !== undefined
      ? String(item.idkabkota)
      : '',
  level: item?.level ?? '',
  tanggal: item?.tanggal ?? '',
  namalibur: item?.namalibur ?? '',
  keterangan: item?.keterangan ?? '',
})

const buildKabKotaLabel = (item: KabKotaApiItem) => {
  const parts = [item.kdkabkota, item.nmkabkota, item.akronim].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : String(item.idkabkota ?? '')
}

export const SetupHariLiburPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'tanggal',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig>(fallbackConfig)
  const [apiItems, setApiItems] = useState<MasterLiburApiItem[]>([])
  const [kabKotaList, setKabKotaList] = useState<KabKotaApiItem[]>([])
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

  const loadData = async () => {
    setModuleConfig(fallbackConfig)
    try {
      const data = await masterLiburApi.list()
      setApiItems(Array.isArray(data) ? data : [])
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal memuat hari libur.')
      setModuleConfig(fallbackConfig)
      setApiItems([])
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadKabKota = async () => {
      try {
        const [pemdaData, kabData, provinces] = await Promise.all([
          apiFetchJson<InfoPemdaItem | InfoPemdaItem[]>(infoPemdaApiUrl, { signal: controller.signal }),
          masterKabKotaApi.list({ signal: controller.signal }),
          apiFetchJson<Array<{ idprovinsi: number; kdprovinsi: string }>>(`${apiV1Url('masterprovinsi')}/`, { signal: controller.signal }),
        ])
        if (!isMounted) return

        const pemda = Array.isArray(pemdaData) ? pemdaData[0] : pemdaData
        const propidValue = pemda?.propid ?? pemda?.paramvalue ?? pemda?.paramnumvalue
        const propid =
          propidValue !== undefined && propidValue !== null ? String(propidValue) : ''
        const province = provinces.find(item => item.kdprovinsi.trim() === propid.trim())
        const provinceId = province ? String(province.idprovinsi) : propid
        const filtered = provinceId
          ? kabData.filter(item => String(item.idprovinsi) === provinceId)
          : kabData

        setKabKotaList(filtered)
      } catch {
        if (!isMounted) return
        setKabKotaList([])
      }
    }

    void loadKabKota()

    return () => {
      isMounted = false
      controller.abort()
    }
  }, [])

  const kabKotaOptions = useMemo(() => {
    return [...kabKotaList].sort((a, b) =>
      String(a.nmkabkota ?? '').localeCompare(String(b.nmkabkota ?? '')),
    )
  }, [kabKotaList])

  const kabKotaById = useMemo(() => {
    const map = new Map<string, string>()
    kabKotaList.forEach((item) => {
      if (item.idkabkota === null || item.idkabkota === undefined) return
      const key = String(item.idkabkota)
      const label = item.nmkabkota?.trim() || key
      map.set(key, label)
    })
    return map
  }, [kabKotaList])

  useEffect(() => {
    const normalized = normalizeApiConfig(apiItems, kabKotaById)
    setModuleConfig(normalized ?? fallbackConfig)
  }, [apiItems, kabKotaById])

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

  const handleAdd = () => {
    setEditingId(null)
    setFormState(buildFormState())
    setSubmitError(null)
    setViewMode('form')
  }

  const handleEdit = (rowId: string) => {
    const numericId = Number(rowId)
    const item = apiItems.find((entry) => entry.idlibur === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const numericId = Number(rowId)
    if (Number.isNaN(numericId)) return
    if (!window.confirm('Hapus data hari libur ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await masterLiburApi.remove(numericId)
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
      if (formState.tanggal && [0, 6].includes(new Date(formState.tanggal).getUTCDay())) {
        throw new Error('Sabtu dan Minggu sudah merupakan hari libur.')
      }
      if (!formState.idkabkota.trim() || !Number.isInteger(Number(formState.idkabkota))) {
        throw new Error('Pilih kabupaten/kota terlebih dahulu.')
      }
      if (!formState.level.trim()) throw new Error('Pilih level terlebih dahulu.')
      const payload: MasterLiburCreateRequest = {
        idkabkota: Number(formState.idkabkota),
        level: formState.level.trim(),
        tanggal: formState.tanggal || null,
        namalibur: formState.namalibur.trim(),
        keterangan: formState.keterangan.trim(),
      }

      if (isEditing && editingId !== null) {
        await masterLiburApi.update(editingId, payload)
      } else {
        await masterLiburApi.create(payload)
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
          title={`Input ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Nama Kab/Kota
                </label>
                <select
                  value={formState.idkabkota}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      idkabkota: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">
                    {kabKotaOptions.length === 0 ? 'Tidak ada data kab/kota' : 'Pilih kab/kota'}
                  </option>
                  {kabKotaOptions.map((item) => {
                    const value =
                      item.idkabkota !== undefined && item.idkabkota !== null
                        ? String(item.idkabkota)
                        : ''
                    if (!value) return null
                    return (
                      <option key={value} value={value}>
                        {buildKabKotaLabel(item)}
                      </option>
                    )
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Level
                </label>
                <select
                  value={formState.level}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      level: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih level</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={formState.tanggal}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      tanggal: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Nama Libur
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={formState.namalibur}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      namalibur: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama hari libur"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={formState.keterangan}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      keterangan: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan keterangan"
                />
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
            aria-label="Kolom pencarian"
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
              placeholder={`Cari ${title}...`}
            aria-label="Cari hari libur"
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
            aria-label="Filter"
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
          className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
        >
          <Plus size={18} /> Tambah Data
        </button>
      </div>

      {submitError ? (
        <div className="text-sm text-red-500 font-semibold">{submitError}</div>
      ) : null}

      <SectionCard
        title={title}
        subtitle="Kelola data hari libur"
        isDarkMode={isDarkMode}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr
                className=""
              >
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
                <th
                  className="px-6 py-3 text-center"
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={moduleConfig.columns.length + 1}
                    className={`px-6 py-6 text-center text-sm ${
                      isDarkMode ? 'text-gray-400' : 'text-gray-500'
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                currentItems.map((row) => {
                  const rowId = String(row.idlibur ?? '')
                  return (
                    <tr
                      key={rowId}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      {moduleConfig.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-6 py-4 ${
                            col.align === 'center' ? 'text-center' : ''
                          } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                        >
                          {row[col.key]}
                        </td>
                      ))}
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-1">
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
                            <Edit
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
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
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center mt-4 gap-4">
          <div
            className={`text-xs font-semibold ${
              isDarkMode ? 'text-slate-300' : 'text-gray-500'
            }`}
          >
            Menampilkan {filteredData.length === 0 ? 0 : indexOfFirstItem + 1}-
            {Math.min(indexOfLastItem, filteredData.length)} dari {filteredData.length}{' '}
            data
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value))
                setCurrentPage(1)
              }}
              className={`px-2 py-1.5 border rounded-md text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-white border-gray-300'
              }`}
            >
              {[5, 10, 25, 50].map((option) => (
                <option key={option} value={option}>
                  {option}/hal
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-md border text-xs font-bold disabled:opacity-50"
              >
              Sebelumnya
              </button>
              {visiblePages.map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold ${
                    currentPage === page
                      ? 'bg-blue-600 text-white'
                      : isDarkMode
                        ? 'border border-slate-600 text-slate-200'
                        : 'border border-gray-300 text-gray-700'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, Math.max(totalPages, 1)))
                }
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-3 py-1.5 rounded-md border text-xs font-bold disabled:opacity-50"
              >
              Berikutnya
              </button>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
