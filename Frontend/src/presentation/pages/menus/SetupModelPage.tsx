import { Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { apiV1Url } from '../../../Api/api'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import {
  appGroupUserApi,
  type AppGroupUserRead,
} from "../../../Api/appgroupuser";
import { appUserMe, getStoredAuth } from "../../../Api/appuser";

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

type ModelApiItem = {
  modelid?: string
  model?: string
  katid?: string
  kdranmor?: string
  created_at?: string
  updated_at?: string
}

type PagedResponse<T> = {
  total?: number
  items?: T[]
}

type JnsKatKendaraanItem = {
  katid?: string
  kendaraan?: string
}

type JnsRanmorItem = {
  kdranmor?: string
  nmranmor?: string
}

const title = 'Model Kendaraan'
const apiBaseUrl = `${apiV1Url('jnsmodel')}/`
const katKendaraanApiUrl = `${apiV1Url('jnskatkendaraan')}/`
const ranmorApiUrl = `${apiV1Url('jnsranmor')}/`

type FormState = {
  modelid: string
  model: string
  katid: string
  kdranmor: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'kode', label: 'Kode' },
    { key: 'model', label: 'Model' },
    { key: 'klasifikasi', label: 'Jenis' },
    { key: 'kendaraan', label: 'Klasifikasi' },
  ],
  data: [
    {
      id: 1,
      kode: 'M01',
      model: 'Sedan',
      klasifikasi: 'Sedan',
      kendaraan: 'Umum/Pribadi',
    },
    {
      id: 2,
      kode: 'M02',
      model: 'SUV',
      klasifikasi: 'SUV',
      kendaraan: 'Umum/Pribadi',
    },
  ],
}

const normalizeApiConfig = (payload: unknown): ModuleConfig | null => {
  const dataSource = Array.isArray(payload)
    ? (payload as ModelApiItem[])
    : Array.isArray((payload as PagedResponse<ModelApiItem>)?.items)
      ? ((payload as PagedResponse<ModelApiItem>).items ?? [])
      : null

  if (!dataSource) {
    return null
  }

  const data = dataSource.map((item) => ({
    id: item.modelid ?? '',
    kode: item.modelid ?? '',
    model: item.model ?? '',
    katid: item.katid ?? '',
    kendaraan: '',
    kdranmor: item.kdranmor ?? '',
    klasifikasi: '',
  }))

  return {
    columns: [
      { key: 'kode', label: 'Kode' },
      { key: 'model', label: 'Model' },
      { key: 'klasifikasi', label: 'Jenis' },
      { key: 'kendaraan', label: 'Klasifikasi' },
    ],
    data,
  }
}

const buildFormState = (item?: ModelApiItem | null): FormState => ({
  modelid: item?.modelid?.trim() ?? '',
  model: item?.model ?? '',
  katid: item?.katid ?? '',
  kdranmor: item?.kdranmor ?? '',
})

const buildKatMap = (items: JnsKatKendaraanItem[]) => {
  return items.reduce<Record<string, string>>((acc, item) => {
    if (item.katid) {
      acc[item.katid] = item.kendaraan ?? ''
    }
    return acc
  }, {})
}

const buildRanmorMap = (items: JnsRanmorItem[]) => {
  return items.reduce<Record<string, string>>((acc, item) => {
    if (item.kdranmor) {
      acc[item.kdranmor] = item.nmranmor ?? ''
    }
    return acc
  }, {})
}

const buildListUrl = (page: number, limit: number, search: string) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  const trimmed = search.trim()
  if (trimmed) {
    params.set('search', trimmed)
  }
  return `${apiBaseUrl}?${params.toString()}`
}

export const SetupModelPage = () => {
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
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<ModelApiItem[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [kategoriList, setKategoriList] = useState<JnsKatKendaraanItem[]>([])
  const [ranmorList, setRanmorList] = useState<JnsRanmorItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const kategoriMap = useMemo(() => buildKatMap(kategoriList), [kategoriList])
  const ranmorMap = useMemo(() => buildRanmorMap(ranmorList), [ranmorList])

  // Added state for group permissions
  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null);
  const canAdd = groupPerm?.stinsert === "Y";
  const canEdit = groupPerm?.stupdate === "Y";
  const canDelete = groupPerm?.stdelete === "Y";

  const searchFieldOptions = useMemo(() => {
    const options = fallbackConfig.columns.map((col) => ({
      label: col.label,
      key: col.key,
    }))
    return [{ label: 'Semua', key: 'all' }, ...options]
  }, [])

   useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;

    const controller = new AbortController();

    const loadMe = async () => {
      try {
        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        });

        // === TAMBAHAN: ambil hak akses group ===
        if (me.kdgroup) {
          const group = await appGroupUserApi.getById(auth, me.kdgroup);
          setGroupPerm(group); // state baru
        }
      } catch (err) {
        console.error("Gagal load user / group permission", err);
      }
    };

    void loadMe();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let isMounted = true
    setModuleConfig(null)

    const load = async () => {
      try {
        const data = await apiFetchJson<PagedResponse<ModelApiItem> | ModelApiItem[]>(
          buildListUrl(currentPage, itemsPerPage, searchQuery),
        )
        if (!isMounted) return
        const normalized = normalizeApiConfig(data)
        setModuleConfig(normalized ?? fallbackConfig)
        if (Array.isArray(data)) {
          setApiItems(data)
          setTotalItems(data.length)
        } else {
          setApiItems(Array.isArray(data?.items) ? data.items : [])
          setTotalItems(typeof data?.total === 'number' ? data.total : 0)
        }
      } catch {
        if (!isMounted) return
        setModuleConfig(fallbackConfig)
        setApiItems([])
        setTotalItems(0)
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [currentPage, itemsPerPage, searchQuery])

  useEffect(() => {
    let isMounted = true

    const loadKategori = async () => {
      try {
        const data = await apiFetchJson<JnsKatKendaraanItem[]>(katKendaraanApiUrl)
        if (!isMounted) return
        setKategoriList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setKategoriList([])
      }
    }

    void loadKategori()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadRanmor = async () => {
      try {
        const data = await apiFetchJson<JnsRanmorItem[]>(ranmorApiUrl)
        if (!isMounted) return
        setRanmorList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setRanmorList([])
      }
    }

    void loadRanmor()

    return () => {
      isMounted = false
    }
  }, [])

  const activeConfig = moduleConfig ?? fallbackConfig

  const [dataList, setDataList] = useState(activeConfig.data)

  useEffect(() => {
    const nextData = activeConfig.data.map((item) => {
      let nextItem = item
      if (item.katid && kategoriMap[item.katid]) {
        nextItem = { ...nextItem, kendaraan: kategoriMap[item.katid] }
      }
      if (item.kdranmor && ranmorMap[item.kdranmor]) {
        nextItem = { ...nextItem, klasifikasi: ranmorMap[item.kdranmor] }
      }
      return nextItem
    })
    setDataList(nextData)
  }, [activeConfig.data, kategoriMap, ranmorMap])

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
    return sortedItems
  }, [dataList, sortConfig, searchQuery, searchField, matchExact])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))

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

  const subtitleContent = `Kelola ${title} dan statusnya`
  const isEditing = editingId !== null

  const loadData = async () => {
    setModuleConfig(null)
    try {
      const data = await apiFetchJson<PagedResponse<ModelApiItem> | ModelApiItem[]>(
        buildListUrl(currentPage, itemsPerPage, searchQuery),
      )
      const normalized = normalizeApiConfig(data)
      setModuleConfig(normalized ?? fallbackConfig)
      if (Array.isArray(data)) {
        setApiItems(data)
        setTotalItems(data.length)
      } else {
        setApiItems(Array.isArray(data?.items) ? data.items : [])
        setTotalItems(typeof data?.total === 'number' ? data.total : 0)
      }
    } catch {
      setModuleConfig(fallbackConfig)
      setApiItems([])
      setTotalItems(0)
    }
  }

  const handleAdd = () => {
    setEditingId(null)
    setFormState(buildFormState())
    setSubmitError(null)
    setViewMode('form')
  }

  const handleEdit = (rowId: string) => {
    const targetId = rowId.trim()
    const item = apiItems.find((entry) => entry.modelid?.trim() === targetId)
    setEditingId(targetId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const targetId = rowId.trim()
    if (!targetId) return
    if (!window.confirm('Hapus data model kendaraan ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(joinUrl(apiBaseUrl, `${targetId}/`), { method: 'DELETE' })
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
      if (formState.modelid.trim()[0] !== formState.katid || formState.kdranmor[0] !== formState.katid) {
        throw new Error('Awalan kode model dan klasifikasi harus sesuai kategori kendaraan.')
      }
      if (isEditing && editingId) {
        const payload = {
          model: formState.model,
          katid: formState.katid,
          kdranmor: formState.kdranmor,
        }
        await apiFetchJson<void>(joinUrl(apiBaseUrl, `${editingId}/`), {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        const payload = {
          modelid: formState.modelid,
          model: formState.model,
          katid: formState.katid,
          kdranmor: formState.kdranmor,
        }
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
          title={`${isEditing ? 'Edit' : 'Tambah'} ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Kode
                </label>
                <input
                  type="text"
                  required minLength={3} maxLength={3}
                  value={formState.modelid}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, modelid: event.target.value }))
                  }
                  disabled={isEditing}
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  } ${isEditing ? 'opacity-60' : ''}`}
                  placeholder="Masukkan kode model"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Model
                </label>
                <input
                  type="text"
                  required maxLength={30}
                  value={formState.model}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, model: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan model kendaraan"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Jenis
                </label>
                <select
                  required
                  value={formState.kdranmor}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kdranmor: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih jenis</option>
                  {ranmorList.map((item) => (
                    <option key={item.kdranmor ?? ''} value={item.kdranmor ?? ''}>
                      {item.nmranmor ?? item.kdranmor ?? ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Klasifikasi
                </label>
                <select
                  required
                  value={formState.katid}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, katid: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih klasifikasi</option>
                  {kategoriList.map((item) => (
                    <option key={item.katid ?? ''} value={item.katid ?? ''}>
                      {item.kendaraan ?? item.katid ?? ''}
                    </option>
                  ))}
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
              aria-label={`Cari ${title}`}
              placeholder={`Cari ${title}...`}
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
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
        {canAdd ? (
          <button
            onClick={handleAdd}
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus size={16} /> Tambah Data
          </button>
        ) : (
          <div className="text-sm text-red-500 font-semibold">
            Tambah data (tidak diizinkan)
          </div>
        )}
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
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
              aria-label="Jumlah baris per halaman"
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
                {activeConfig.columns.map((col) => (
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
              {currentItems.map((item, idx) => (
                <tr
                  key={String(item.id ?? `${item.kode}-${idx}`)}
                  className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                >
                  {activeConfig.columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-6 py-4 ${
                        col.align === 'center' ? 'text-center' : ''
                      } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                    >
                      <span
                        className={
                          col.font === 'bold'
                            ? 'font-bold text-gray-800 dark:text-white'
                            : col.font === 'mono'
                              ? 'font-mono text-blue-600'
                              : ''
                        }
                      >
                        {String(item[col.key] ?? '')}
                      </span>
                    </td>
                  ))}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end items-center gap-1">
                      {canEdit ? (
                        <button
                          onClick={() => handleEdit(String(item.id ?? ""))}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? "text-amber-400 hover:text-amber-400/10"
                              : "text-black-600 hover:bg-black-50"
                          }`}
                          title="Edit Data"
                        >
                          <Edit
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      ) : (
                        <span className="text-xs italic text-gray-400">
                          Aksi (tidak diizinkan)
                        </span>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => handleDelete(String(item.id ?? ""))}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? "text-red-400 hover:bg-red-400/10"
                              : "text-red-600 hover:bg-red-50"
                          }`}
                          title="Hapus Data"
                          disabled={isSubmitting}
                        >
                          <Trash2
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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
            {indexOfFirstItem + currentItems.length} dari {totalItems} data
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
