import { Edit, Filter, Save, Search } from 'lucide-react'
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

type UmumApiItem = {
  pemdaid?: string
  nomor?: number
  namaparam?: string
  paramvalue?: string | null
  created_at?: string
  updated_at?: string
}

const title = 'Data Umum'
const apiBaseUrl = `${apiV1Url('infopemda')}/`

type FormState = {
  nomor: string
  namaparam: string
  paramvalue: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'nama', label: 'Nama Setup' },
    { key: 'nilai', label: 'Data Setup' },
  ],
  data: [
    { id: 'alamat_pemda', nama: 'Alamat', nilai: 'Alamat kantor utama' },
    { id: 'badan_singkat', nama: 'Akronim Dinas', nilai: 'Bapenda' },
  ],
}

const normalizeApiConfig = (payload: unknown): ModuleConfig | null => {
  if (!Array.isArray(payload)) {
    return null
  }

  const data = (payload as UmumApiItem[]).map((item) => ({
    id: item.pemdaid ?? '',
    nama: item.namaparam ?? '',
    nilai: item.paramvalue ?? '',
    nomor: item.nomor ?? '',
  }))

  return {
    columns: [
      { key: 'nama', label: 'Nama Setup' },
      { key: 'nilai', label: 'Data Setup' },
    ],
    data,
  }
}

const buildFormState = (item?: UmumApiItem | null): FormState => ({
  nomor: item?.nomor !== undefined ? String(item.nomor) : '',
  namaparam: item?.namaparam ?? '',
  paramvalue: item?.paramvalue ?? '',
})

const toNumberOrZero = (value: string) => {
  const parsed = Number(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

const buildListUrl = (search: string) => {
  const params = new URLSearchParams()
  const trimmed = search.trim()
  if (trimmed) {
    params.set('search', trimmed)
  }
  const query = params.toString()
  return query ? `${apiBaseUrl}?${query}` : apiBaseUrl
}

export const SetupUmumPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'nama',
    direction: 'asc',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<UmumApiItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

   // Added state for group permissions
  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null);
  const canEdit = groupPerm?.stupdate === "Y";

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
        const data = await apiFetchJson<UmumApiItem[]>(buildListUrl(searchQuery))
        if (!isMounted) return
        const normalized = normalizeApiConfig(data)
        setModuleConfig(normalized ?? fallbackConfig)
        setApiItems(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setModuleConfig(fallbackConfig)
        setApiItems([])
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [searchQuery])

  const activeConfig = moduleConfig ?? fallbackConfig

  const [dataList, setDataList] = useState(activeConfig.data)

  useEffect(() => {
    setDataList(activeConfig.data)
  }, [activeConfig.data])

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

  const currentItems = filteredData

  const subtitleContent = `Kelola ${title} dan statusnya`
  const isEditing = editingId !== null

  const loadData = async () => {
    setModuleConfig(null)
    try {
      const data = await apiFetchJson<UmumApiItem[]>(buildListUrl(searchQuery))
      const normalized = normalizeApiConfig(data)
      setModuleConfig(normalized ?? fallbackConfig)
      setApiItems(Array.isArray(data) ? data : [])
    } catch {
      setModuleConfig(fallbackConfig)
      setApiItems([])
    }
  }

  const handleEdit = (rowId: string) => {
    const targetId = rowId.trim()
    const item = apiItems.find((entry) => entry.pemdaid === targetId)
    setEditingId(targetId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingId) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const payload = {
        nomor: toNumberOrZero(formState.nomor),
        namaparam: formState.namaparam,
        paramvalue: formState.paramvalue || null,
      }
      await apiFetchJson<void>(joinUrl(apiBaseUrl, editingId), {
        method: 'PUT',
        body: JSON.stringify(payload),
      })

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
                  Nama Setup
                </label>
                <input
                  type="text"
                  value={formState.namaparam}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, namaparam: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama setup"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Data Setup
                </label>
                <input
                  type="text"
                  value={formState.paramvalue}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, paramvalue: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan data setup"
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
              aria-label={`Cari ${title}`}
              placeholder={`Cari ${title}...`}
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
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
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
        noPadding
        isDarkMode={isDarkMode}
        action={null}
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
                  key={String(item.id ?? `${item.nama}-${idx}`)}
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
                        <div className="text-xs italic text-gray-400">
                          Aksi (tidak diizinkan)
                        </div>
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
            Menampilkan {currentItems.length} data
          </span>
          <div />
        </div>
      </SectionCard>
    </div>
  )
}
