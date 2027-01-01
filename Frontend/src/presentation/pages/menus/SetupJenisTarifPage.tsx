import { Edit, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { apiV1Url } from '../../../Api/api'
import { jnsKendaraanApi } from '../../../Api/jnskendaraan'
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

type PagedResponse<T> = {
  total?: number
  items?: T[]
}

type JenisTarifApiItem = {
  kdjnstarif?: string
  nmjnstarif?: string
  idupt?: number
  jnskendid?: string
  idrekd?: number
  status?: string | null
  created_at?: string
  updated_at?: string
}

type JnsKendaraanItem = {
  jnskendid?: string
  jnskend?: string
}

type MasterRekdItem = {
  idrekd?: number
  nmrek?: string
  mtglevel?: string | number
}

type MasterUptItem = {
  idupt?: number
  nmupt?: string
  kdlevel?: string
}

const title = 'Jenis Tarif'
const apiBaseUrl = `${apiV1Url('jnstarif')}/`
const masterRekdApiUrl = `${apiV1Url('masterrekd')}/`
const masterUptApiUrl = `${apiV1Url('masterupt')}/`

type FormState = {
  kdjnstarif: string
  nmjnstarif: string
  jnskendid: string
  idupt: string
  idrekd: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'kode', label: 'Kode' },
    { key: 'nama', label: 'Jenis Tarif' },
    { key: 'kendaraan', label: 'Kendaraan' },
    { key: 'rekening', label: 'Rekening' },
  ],
  data: [
    {
      id: '101',
      kode: '101',
      nama: 'PKB/BBN-KB Sedan',
      kendaraan: 'A01. Sedan',
      rekening: 'Lain-lain Pendapatan Asli Daerah',
    },
  ],
}

const normalizeApiConfig = (payload: unknown): ModuleConfig | null => {
  const items =
    Array.isArray(payload)
      ? (payload as JenisTarifApiItem[])
      : typeof payload === 'object' &&
          payload !== null &&
          'items' in payload &&
          Array.isArray((payload as PagedResponse<JenisTarifApiItem>).items)
        ? (payload as PagedResponse<JenisTarifApiItem>).items!
        : null

  if (!items) {
    return null
  }

  const data = items.map((item) => ({
    id: item.kdjnstarif ?? '',
    kode: item.kdjnstarif ?? '',
    nama: item.nmjnstarif ?? '',
    jnskendid: item.jnskendid ?? '',
    kendaraan: '',
    idrekd: item.idrekd ?? '',
    rekening: '',
  }))

  return {
    columns: [
      { key: 'kode', label: 'Kode' },
      { key: 'nama', label: 'Jenis Tarif' },
      { key: 'kendaraan', label: 'Kendaraan' },
      { key: 'rekening', label: 'Rekening' },
    ],
    data,
  }
}

const buildKendaraanMap = (items: JnsKendaraanItem[]) => {
  return items.reduce<Record<string, string>>((acc, item) => {
    if (item.jnskendid) {
      const label = item.jnskend ? `${item.jnskendid}. ${item.jnskend}` : item.jnskendid
      acc[item.jnskendid] = label
    }
    return acc
  }, {})
}

const fetchAllKendaraan = async () => {
  const limit = 200
  const maxPages = 50
  let page = 1
  let allItems: JnsKendaraanItem[] = []
  let total: number | null = null

  while (page <= maxPages) {
    const batch = await jnsKendaraanApi.list({ page, limit }) as unknown
    const normalized = Array.isArray(batch) ? batch : []
    allItems = allItems.concat(normalized)

    if (
      total === null &&
      typeof batch === 'object' &&
      batch !== null &&
      'total' in batch &&
      typeof (batch as { total?: unknown }).total === 'number'
    ) {
      total = (batch as { total: number }).total
    }

    if (typeof total === 'number' && allItems.length >= total) break
    if (normalized.length === 0) break
    page += 1
  }

  return allItems
}

const fetchAllJenisTarif = async () => {
  const limit = 200
  const maxPages = 200
  let page = 1
  let allItems: JenisTarifApiItem[] = []

  while (page <= maxPages) {
    const batch = await apiFetchJson<PagedResponse<JenisTarifApiItem>>(
      buildListUrl(page, limit),
    )
    const normalized = Array.isArray(batch)
      ? batch
      : Array.isArray(batch.items)
        ? batch.items
        : []

    allItems = allItems.concat(normalized)

    const total =
      typeof batch === 'object' && batch !== null && 'total' in batch && typeof batch.total === 'number'
        ? batch.total
        : null

    if (typeof total === 'number' && allItems.length >= total) break
    if (normalized.length === 0) break

    page += 1
  }

  return allItems
}

const buildRekdMap = (items: MasterRekdItem[]) => {
  return items.reduce<Record<string, string>>((acc, item) => {
    if (item.idrekd !== undefined) {
      acc[String(item.idrekd)] = item.nmrek ?? ''
    }
    return acc
  }, {})
}

const buildFormState = (item?: JenisTarifApiItem | null): FormState => ({
  kdjnstarif: item?.kdjnstarif ?? '',
  nmjnstarif: item?.nmjnstarif ?? '',
  jnskendid: item?.jnskendid ?? '',
  idupt: item?.idupt !== undefined ? String(item.idupt) : '',
  idrekd: item?.idrekd !== undefined ? String(item.idrekd) : '',
})

const toNumberOrZero = (value: string) => {
  const parsed = Number(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

const isDuplicateKode = (
  kode: string,
  items: JenisTarifApiItem[],
  currentId: string | null,
) => {
  const normalized = kode.trim().toLowerCase()
  if (!normalized) return false
  return items.some((item) => {
    const itemKode = item.kdjnstarif?.trim().toLowerCase() ?? ''
    if (!itemKode) return false
    if (currentId && item.kdjnstarif?.trim() === currentId.trim()) return false
    return itemKode === normalized
  })
}

const buildListUrl = (page: number, limit: number) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  return `${apiBaseUrl}?${params.toString()}`
}

const toSubmitErrorMessage = (error: unknown) => {
  const message = error instanceof Error ? error.message : 'Gagal menyimpan data.'
  const normalized = message.toLowerCase()
  if (
    normalized.includes('duplicate') ||
    normalized.includes('already exists') ||
    normalized.includes('sudah ada')
  ) {
    return 'Kode Jenis Tarif sudah ada.'
  }
  return message
}

export const SetupJenisTarifPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'kode',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<JenisTarifApiItem[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [kendaraanList, setKendaraanList] = useState<JnsKendaraanItem[]>([])
  const [uptList, setUptList] = useState<MasterUptItem[]>([])
  const [rekeningList, setRekeningList] = useState<MasterRekdItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const kendaraanMap = useMemo(() => buildKendaraanMap(kendaraanList), [kendaraanList])
  const rekeningMap = useMemo(() => buildRekdMap(rekeningList), [rekeningList])

  useEffect(() => {
    let isMounted = true
    setModuleConfig(null)

    const load = async () => {
      try {
        const items = await fetchAllJenisTarif()
        if (!isMounted) return
        const normalized = normalizeApiConfig(items)
        setModuleConfig(normalized ?? fallbackConfig)
        setApiItems(items)
        setTotalItems(items.length)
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
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadKendaraan = async () => {
      try {
        const data = await fetchAllKendaraan()
        if (!isMounted) return
        setKendaraanList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setKendaraanList([])
      }
    }

    void loadKendaraan()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadRekening = async () => {
      try {
        const data = await apiFetchJson<MasterRekdItem[]>(masterRekdApiUrl)
        if (!isMounted) return
        const filtered = Array.isArray(data)
          ? data.filter((item) => String(item.mtglevel ?? '').includes('3'))
          : []
        setRekeningList(filtered)
      } catch {
        if (!isMounted) return
        setRekeningList([])
      }
    }

    void loadRekening()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadUpt = async () => {
      try {
        const data = await apiFetchJson<MasterUptItem[]>(masterUptApiUrl)
        if (!isMounted) return
        const filtered = Array.isArray(data)
          ? data.filter((item) => String(item.kdlevel ?? '') === '2')
          : []
        setUptList(filtered)
      } catch {
        if (!isMounted) return
        setUptList([])
      }
    }

    void loadUpt()

    return () => {
      isMounted = false
    }
  }, [])

  const activeConfig = moduleConfig ?? fallbackConfig
  const [dataList, setDataList] = useState(activeConfig.data)

  useEffect(() => {
    const nextData = activeConfig.data.map((item) => {
      let nextItem = item
      if (item.jnskendid && kendaraanMap[item.jnskendid]) {
        nextItem = { ...nextItem, kendaraan: kendaraanMap[item.jnskendid] }
      }
      const idrekdKey = item.idrekd !== undefined ? String(item.idrekd) : ''
      if (idrekdKey && rekeningMap[idrekdKey]) {
        nextItem = { ...nextItem, rekening: rekeningMap[idrekdKey] }
      }
      return nextItem
    })
    setDataList(nextData)
  }, [activeConfig.data, kendaraanMap, rekeningMap])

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
    return sortedItems
  }, [dataList, sortConfig])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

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
      const items = await fetchAllJenisTarif()
      const normalized = normalizeApiConfig(items)
      setModuleConfig(normalized ?? fallbackConfig)
      setApiItems(items)
      setTotalItems(items.length)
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
    const item = apiItems.find((entry) => entry.kdjnstarif === targetId)
    setEditingId(targetId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const targetId = rowId.trim()
    if (!targetId) return
    if (!window.confirm('Hapus data jenis tarif ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(joinUrl(apiBaseUrl, targetId), { method: 'DELETE' })
      await loadData()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menghapus data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)

    setIsSubmitting(true)
    try {
      if (!isEditing) {
        let itemsForValidation = apiItems
        try {
          itemsForValidation = await fetchAllJenisTarif()
        } catch {
          // Fallback ke data halaman aktif; backend tetap menjadi validasi akhir.
          itemsForValidation = apiItems
        }

        if (isDuplicateKode(formState.kdjnstarif, itemsForValidation, editingId)) {
          setSubmitError('Kode Jenis Tarif sudah ada.')
          return
        }
      }

      if (isEditing && editingId) {
        const payload = {
          nmjnstarif: formState.nmjnstarif,
          jnskendid: formState.jnskendid,
          idrekd: toNumberOrZero(formState.idrekd),
          idupt: toNumberOrZero(formState.idupt),
        }
        await apiFetchJson<void>(joinUrl(apiBaseUrl, editingId), {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        const payload = {
          kdjnstarif: formState.kdjnstarif,
          nmjnstarif: formState.nmjnstarif,
          jnskendid: formState.jnskendid,
          idrekd: toNumberOrZero(formState.idrekd),
          idupt: toNumberOrZero(formState.idupt),
        }
        await apiFetchJson<void>(apiBaseUrl, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      await loadData()
      setViewMode('list')
    } catch (error) {
      setSubmitError(toSubmitErrorMessage(error))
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
                  maxLength={3}
                  value={formState.kdjnstarif}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kdjnstarif: event.target.value }))
                  }
                  disabled={isEditing}
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  } ${isEditing ? 'opacity-60' : ''}`}
                  placeholder="Masukkan kode jenis tarif"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Jenis Tarif
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={formState.nmjnstarif}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, nmjnstarif: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama jenis tarif"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Kendaraan
                </label>
                <select
                  value={formState.jnskendid}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, jnskendid: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih kendaraan</option>
                  {kendaraanList.map((item) => (
                    <option key={item.jnskendid ?? ''} value={item.jnskendid ?? ''}>
                      {item.jnskendid && kendaraanMap[item.jnskendid]
                        ? kendaraanMap[item.jnskendid]
                        : item.jnskendid ?? ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Pengelola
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
                  <option value="">Pilih pengelola</option>
                  {uptList.map((item) => (
                    <option key={String(item.idupt ?? '')} value={String(item.idupt ?? '')}>
                      {item.nmupt ?? String(item.idupt ?? '')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Rekening
                </label>
                <select
                  value={formState.idrekd}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idrekd: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih rekening</option>
                  {rekeningList.map((item) => (
                    <option key={String(item.idrekd ?? '')} value={String(item.idrekd ?? '')}>
                      {item.nmrek ?? String(item.idrekd ?? '')}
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
        className={`p-4 rounded-lg border flex justify-end items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={16} /> Tambah Data
        </button>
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
                      <button
                        onClick={() => handleEdit(String(item.id ?? ''))}
                        className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode
                            ? 'text-amber-400 hover:text-amber-400/10'
                            : 'text-black-600 hover:bg-black-50'
                        }`}
                        title="Edit Data"
                      >
                        <Edit
                          size={18}
                          className="group-hover:scale-110 transition-transform"
                        />
                      </button>
                      <button
                        onClick={() => handleDelete(String(item.id ?? ''))}
                        className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode
                            ? 'text-red-400 hover:bg-red-400/10'
                            : 'text-red-600 hover:bg-red-50'
                        }`}
                        title="Hapus Data"
                        disabled={isSubmitting}
                      >
                        <Trash2
                          size={18}
                          className="group-hover:scale-110 transition-transform"
                        />
                      </button>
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
            {indexOfFirstItem + currentItems.length} dari {totalItems}{' '}
            data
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
