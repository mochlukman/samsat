import { Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { masterPegawaiApi, MASTERPEGAWAI_API_BASE_URL } from '../../../Api/masterpegawai'
import { getStoredAuth } from '../../../Api/auth'
import { masterUptApi, type MasterUptRead } from '../../../Api/masterupt'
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

type PegawaiApiItem = {
  idpegawai?: number
  idktp?: number | null
  nip?: string | null
  nik?: string | null
  nama?: string | null
  idupt?: number | null
  status?: string | number | null
  jabatan?: string | null
  pangkat?: string | null
  golongan?: string | null
  uid?: string | null
  telepon?: string | null
  created_at?: string | null
  updated_at?: string | null
  created_by?: string | null
  updated_by?: string | null
}



const fetchData = async (signal?: AbortSignal): Promise<PegawaiApiItem[]> => {
  const auth = getStoredAuth()
  if (!auth) throw new Error('Sesi login tidak tersedia. Silakan masuk kembali.')
  const items: PegawaiApiItem[] = []
  for (let page = 1; ; page += 1) {
    const batch = await masterPegawaiApi.list(auth, { page, limit: 200 }, { signal })
    items.push(...batch)
    if (batch.length < 200) return items
  }
}

const title = 'Data Pegawai'
const apiBaseUrl = `${MASTERPEGAWAI_API_BASE_URL}/`

type FormState = {
  nip: string
  nik: string
  nama: string
  jabatan: string
  pangkat: string
  golongan: string
  idupt: string
  uid: string
  telepon: string
  status: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'id', label: 'No', align: 'center' },
    { key: 'nip', label: 'NIP' },
    { key: 'nama', label: 'Nama Pegawai' },
    { key: 'jabatan', label: 'Jabatan' },
    { key: 'pangkat', label: 'Pangkat' },
    { key: 'status', label: 'Status', align: 'center' },
  ],
  data: [],
}

const golonganOptions = [
  { code: 'Ia', pangkat: 'Juru Muda' },
  { code: 'Ib', pangkat: 'Juru Muda Tk.I' },
  { code: 'Ic', pangkat: 'Juru' },
  { code: 'Id', pangkat: 'Juru Tk.I' },
  { code: 'IIa', pangkat: 'Pengatur Muda' },
  { code: 'IIb', pangkat: 'Pengatur Muda Tk.I' },
  { code: 'IIc', pangkat: 'Pengatur' },
  { code: 'IId', pangkat: 'Pengatur Tk.I' },
  { code: 'IIIa', pangkat: 'Penata Muda' },
  { code: 'IIIb', pangkat: 'Penata Muda Tk.I' },
  { code: 'IIIc', pangkat: 'Penata' },
  { code: 'IIId', pangkat: 'Penata Tk.I' },
  { code: 'IVa', pangkat: 'Pembina' },
  { code: 'IVb', pangkat: 'Pembina Tk.I' },
  { code: 'IVc', pangkat: 'Pembina Utama Muda' },
  { code: 'IVd', pangkat: 'Pembina Utama Madya' },
  { code: 'IVe', pangkat: 'Pembina Utama' },
]

const findGolonganByPangkat = (pangkat: string) =>
  golonganOptions.find((option) => option.pangkat === pangkat)

const findPangkatByGolongan = (golongan: string) =>
  golonganOptions.find((option) => option.code === golongan)

const formatStatus = (value?: string | number | null) => {
  if (value === '1' || value === 1) return 'Aktif'
  if (value === '0' || value === 0) return 'Non Aktif'
  return value ? String(value) : ''
}

const normalizeApiConfig = (payload: unknown): ModuleConfig | null => {
  if (!Array.isArray(payload)) {
    return null
  }

  const data = (payload as PegawaiApiItem[]).map((item) => ({
    id: item.idpegawai ?? '',
    nip: item.nip ?? '',
    nama: item.nama ?? '',
    jabatan: item.jabatan ?? '',
    pangkat: item.pangkat ?? '',
    status: formatStatus(item.status),
  }))

  return {
    columns: [
      { key: 'id', label: 'No', align: 'center' },
      { key: 'nip', label: 'NIP' },
      { key: 'nama', label: 'Nama Pegawai' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'pangkat', label: 'Pangkat' },
      { key: 'status', label: 'Status', align: 'center' },
    ],
    data,
  }
}

const buildFormState = (item?: PegawaiApiItem | null): FormState => ({
  nip: item?.nip?.trim() ?? '',
  nik: item?.nik ?? '',
  nama: item?.nama ?? '',
  jabatan: item?.jabatan ?? '',
  pangkat: item?.pangkat ?? '',
  golongan: item?.golongan ?? '',
  idupt: item?.idupt !== undefined && item?.idupt !== null ? String(item.idupt) : '',
  uid: item?.uid ?? '',
  telepon: item?.telepon ?? '',
  status:
    item?.status !== undefined && item?.status !== null ? String(item.status) : '1',
})

const buildPayload = (state: FormState) => {
  const payload: Record<string, string> = {
    nip: state.nip.trim(),
    nama: state.nama.trim(),
    status: state.status,
  }

  if (state.nik.trim()) payload.nik = state.nik.trim()
  if (state.jabatan.trim()) payload.jabatan = state.jabatan.trim()
  if (state.pangkat.trim()) payload.pangkat = state.pangkat.trim()
  if (state.golongan.trim()) payload.golongan = state.golongan.trim()
  if (state.idupt.trim()) payload.idupt = state.idupt.trim()
  if (state.uid.trim()) payload.uid = state.uid.trim()
  if (state.telepon.trim()) payload.telepon = state.telepon.trim()

  return payload
}

export const SetupPegawaiPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'nip',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [apiItems, setApiItems] = useState<PegawaiApiItem[]>([])
  const [uptError, setUptError] = useState<string | null>(null)
  const [uptList, setUptList] = useState<MasterUptRead[]>([])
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
        setLoadError(error instanceof Error ? error.message : 'Gagal memuat data pegawai.')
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

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadUpt = async () => {
      setUptError(null)
      try {
        const auth = getStoredAuth()
        if (!auth) throw new Error('Sesi login tidak tersedia. Silakan masuk kembali.')
        const items: MasterUptRead[] = []
        for (let page = 1; ; page += 1) {
          const batch = await masterUptApi.list(auth, { page, limit: 200 }, { signal: controller.signal })
          if (!isMounted) return
          items.push(...batch)
          if (batch.length < 200) break
        }
        setUptList(items)
      } catch (error) {
        if (!isMounted) return
        setUptList([])
        setUptError(error instanceof Error ? error.message : 'Gagal memuat daftar UPT.')
      }
    }

    void loadUpt()

    return () => {
      isMounted = false
      controller.abort()
    }
  }, [])

  const activeConfig = moduleConfig ?? fallbackConfig

  const [dataList, setDataList] = useState(activeConfig.data)

  useEffect(() => {
    setDataList(activeConfig.data)
    setCurrentPage(1)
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

  const subtitleContent = `Kelola ${title} dan statusnya`
  const isEditing = editingId !== null

  useEffect(() => {
    const selected = findGolonganByPangkat(formState.pangkat)
    if (!selected) return
    if (formState.golongan === selected.code) return
    setFormState((prev) => ({ ...prev, golongan: selected.code }))
  }, [formState.pangkat, formState.golongan])

  useEffect(() => {
    const selected = findPangkatByGolongan(formState.golongan)
    if (!selected) return
    if (formState.pangkat === selected.pangkat) return
    setFormState((prev) => ({ ...prev, pangkat: selected.pangkat }))
  }, [formState.golongan, formState.pangkat])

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
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data pegawai.')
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
    const item = apiItems.find((entry) => entry.idpegawai === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const numericId = Number(rowId)
    if (Number.isNaN(numericId)) return
    if (!window.confirm('Hapus data pegawai ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(joinUrl(apiBaseUrl, `${numericId}/`), {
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
      const payload = buildPayload(formState)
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
          title={`${isEditing ? 'Edit' : 'Tambah'} ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  NIP
                </label>
                <input
                  type="text"
                  required inputMode="numeric" pattern="[0-9]{18}" maxLength={18} title="NIP harus terdiri dari 18 angka"
                  value={formState.nip}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, nip: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan NIP"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  NIK
                </label>
                <input
                  type="text"
                  value={formState.nik}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, nik: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan NIK"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Nama
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={formState.nama}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, nama: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama pegawai"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Jabatan
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={formState.jabatan}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, jabatan: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan jabatan"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Pangkat dan Golongan
                </label>
                <select
                  value={formState.pangkat}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, pangkat: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih pangkat</option>
                  {golonganOptions.map((option) => (
                    <option key={option.pangkat} value={option.pangkat}>
                      {`${option.code} - ${option.pangkat}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  ID UPT
                </label>
                <select
                  value={formState.idupt}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idupt: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih UPT</option>
                  {uptList.map((upt) => (
                    <option key={upt.idupt} value={String(upt.idupt)}>
                      {`${upt.kdupt ?? ''} - ${upt.nmupt ?? ''}`.trim()}
                    </option>
                  ))}
                </select>
                {uptError ? <p role="alert" className="mt-1 text-sm text-red-500">{uptError}</p> : null}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  User Id
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={formState.uid}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, uid: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan User Id"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Telepon
                </label>
                <input
                  type="text"
                  value={formState.telepon}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, telepon: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan telepon"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Status
                </label>
                <select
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
              {currentItems.length === 0 ? (
                <tr>
                  <td colSpan={activeConfig.columns.length + 1} className="px-6 py-4 text-center text-sm text-gray-500">
                    {isLoading ? 'Memuat data pegawai...' : loadError ? 'Data gagal dimuat.' : 'Tidak ada data pegawai.'}
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item, idx) => {
                const rowId = String(item.id ?? '')
                return (
                  <tr
                    key={String(item.id ?? `${item.nip}-${idx}`)}
                    className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                  >
                    {activeConfig.columns.map((col) => (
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
                            {String(item.status)}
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
