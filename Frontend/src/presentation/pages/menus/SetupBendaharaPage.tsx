import { Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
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

type BendaharaApiItem = {
  idbend?: number
  idpegawai?: number
  idbank?: number
  norek?: string | null
  namarek?: string | null
  jnsbend?: string | null
  status?: string | number | null
  jabatan?: string | null
  pangkat?: string | null
  uid?: string | null
  koordinator?: number | null
  idrekening?: number | null
  telepon?: string | null
  ket?: string | null
  created_at?: string
  updated_at?: string
  created_by?: string | null
  updated_by?: string | null
}

type PegawaiApiItem = {
  idpegawai?: number
  nip?: string
  nama?: string
  jabatan?: string | null
  pangkat?: string | null
  uid?: string | null
  telepon?: string | null
}

type BankApiItem = {
  idbank?: number
  kodebank?: string
  namabank?: string
}

type UptApiItem = {
  idupt?: number
  kdupt?: string
  nmupt?: string
}

type RekNrcApiItem = {
  idreknrc?: number
  nmrek?: string
  kdreknrc?: string
  rek_type?: string
}

const title = 'Data Bendahara'
const apiBaseUrl = 'http://127.0.0.1:8000/api/v1/masterbendahara/'
const pegawaiApiUrl = 'http://127.0.0.1:8000/api/v1/masterpegawai/'
const bankApiUrl = 'http://127.0.0.1:8000/api/v1/masterbank/'
const uptApiUrl = 'http://127.0.0.1:8000/api/v1/masterupt/'
const reknrcApiUrl = 'http://127.0.0.1:8000/api/v1/masterreknrc/'

type FormState = {
  idpegawai: string
  idbank: string
  norek: string
  namarek: string
  jnsbend: string
  jabatan: string
  pangkat: string
  uid: string
  koordinator: string
  idrekening: string
  telepon: string
  ket: string
  status: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'id', label: 'No', align: 'center' },
    { key: 'namarek', label: 'Nama Rekening' },
    { key: 'norek', label: 'No. Rekening' },
    { key: 'jnsbend', label: 'Jenis', align: 'center' },
    { key: 'jabatan', label: 'Jabatan' },
    { key: 'status', label: 'Status', align: 'center' },
  ],
  data: [
    {
      id: 1,
      namarek: 'ABDULLAH ALHADAR',
      norek: '14534656578',
      jnsbend: '1',
      jabatan: 'Bendahara Penerimaan',
      status: 'Aktif',
    },
  ],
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

  const data = (payload as BendaharaApiItem[]).map((item) => ({
    id: item.idbend ?? '',
    namarek: item.namarek ?? '',
    norek: item.norek ?? '',
    jnsbend: item.jnsbend ?? '',
    jabatan: item.jabatan ?? '',
    status: formatStatus(item.status),
  }))

  return {
    columns: [
      { key: 'id', label: 'No', align: 'center' },
      { key: 'namarek', label: 'Nama Rekening' },
      { key: 'norek', label: 'No. Rekening' },
      { key: 'jnsbend', label: 'Jenis', align: 'center' },
      { key: 'jabatan', label: 'Jabatan' },
      { key: 'status', label: 'Status', align: 'center' },
    ],
    data,
  }
}

const isModuleConfig = (payload: unknown): payload is ModuleConfig => {
  if (typeof payload !== 'object' || payload === null) {
    return false
  }
  const value = payload as ModuleConfig
  return Array.isArray(value.columns) && Array.isArray(value.data)
}

const buildFormState = (item?: BendaharaApiItem | null): FormState => ({
  idpegawai: item?.idpegawai !== undefined ? String(item.idpegawai) : '',
  idbank: item?.idbank !== undefined ? String(item.idbank) : '',
  norek: item?.norek ?? '',
  namarek: item?.namarek ?? '',
  jnsbend: item?.jnsbend ?? '',
  jabatan: item?.jabatan ?? '',
  pangkat: item?.pangkat ?? '',
  uid: item?.uid ?? '',
  koordinator: item?.koordinator !== undefined && item?.koordinator !== null ? String(item.koordinator) : '',
  idrekening: item?.idrekening !== undefined && item?.idrekening !== null ? String(item.idrekening) : '',
  telepon: item?.telepon ?? '',
  ket: item?.ket ?? '',
  status:
    item?.status !== undefined && item?.status !== null ? String(item.status) : '1',
})

const buildPayload = (state: FormState) => {
  const payload: Record<string, string> = {
    namarek: state.namarek.trim(),
    norek: state.norek.trim(),
    jnsbend: state.jnsbend.trim(),
    status: state.status,
  }

  if (state.idpegawai.trim()) payload.idpegawai = state.idpegawai.trim()
  if (state.idbank.trim()) payload.idbank = state.idbank.trim()
  if (state.jabatan.trim()) payload.jabatan = state.jabatan.trim()
  if (state.pangkat.trim()) payload.pangkat = state.pangkat.trim()
  if (state.uid.trim()) payload.uid = state.uid.trim()
  if (state.koordinator.trim()) payload.koordinator = state.koordinator.trim()
  if (state.idrekening.trim()) payload.idrekening = state.idrekening.trim()
  if (state.telepon.trim()) payload.telepon = state.telepon.trim()
  if (state.ket.trim()) payload.ket = state.ket.trim()

  return payload
}

export const SetupBendaharaPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'namarek',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<BendaharaApiItem[]>([])
  const [pegawaiList, setPegawaiList] = useState<PegawaiApiItem[]>([])
  const [bankList, setBankList] = useState<BankApiItem[]>([])
  const [uptList, setUptList] = useState<UptApiItem[]>([])
  const [reknrcList, setReknrcList] = useState<RekNrcApiItem[]>([])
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
    setModuleConfig(null)

    const load = async () => {
      try {
        const data = await apiFetchJson<BendaharaApiItem[]>(apiBaseUrl)
        if (!isMounted) return
        const normalized = normalizeApiConfig(data)
        setModuleConfig(
          normalized ?? (isModuleConfig(data) ? data : fallbackConfig),
        )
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
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadReknrc = async () => {
      try {
        const data = await apiFetchJson<RekNrcApiItem[]>(reknrcApiUrl)
        if (!isMounted) return
        const list = Array.isArray(data) ? data : []
        const filtered = list.filter(
          (item) =>
            (item.nmrek ?? '') === 'Kas di Bendahara Penerimaan' &&
            (item.rek_type ?? '') === 'D',
        )
        setReknrcList(filtered)
      } catch {
        if (!isMounted) return
        setReknrcList([])
      }
    }

    void loadReknrc()

    return () => {
      isMounted = false
    }
  }, [])
  useEffect(() => {
    let isMounted = true

    const loadUpt = async () => {
      try {
        const data = await apiFetchJson<UptApiItem[]>(uptApiUrl)
        if (!isMounted) return
        setUptList(Array.isArray(data) ? data : [])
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
  useEffect(() => {
    let isMounted = true

    const loadBanks = async () => {
      try {
        const data = await apiFetchJson<BankApiItem[]>(bankApiUrl)
        if (!isMounted) return
        setBankList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setBankList([])
      }
    }

    void loadBanks()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadPegawai = async () => {
      try {
        const data = await apiFetchJson<PegawaiApiItem[]>(pegawaiApiUrl)
        if (!isMounted) return
        setPegawaiList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setPegawaiList([])
      }
    }

    void loadPegawai()

    return () => {
      isMounted = false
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

  const subtitleContent = `Manajemen data ${title} aktif`
  const isEditing = editingId !== null

  useEffect(() => {
    if (isEditing) return
    const selectedId = formState.idpegawai.trim()
    if (!selectedId) return
    const pegawai = pegawaiList.find(
      (item) => String(item.idpegawai ?? '') === selectedId,
    )
    if (!pegawai) return
    setFormState((prev) => ({
      ...prev,
      jabatan: pegawai.jabatan ?? '',
      pangkat: pegawai.pangkat ?? '',
      uid: pegawai.uid ?? '',
      telepon: pegawai.telepon ?? '',
    }))
  }, [formState.idpegawai, isEditing, pegawaiList])

  const loadData = async () => {
    setModuleConfig(null)
    try {
      const data = await apiFetchJson<BendaharaApiItem[]>(apiBaseUrl)
      const normalized = normalizeApiConfig(data)
      setModuleConfig(
        normalized ?? (isModuleConfig(data) ? data : fallbackConfig),
      )
      setApiItems(Array.isArray(data) ? data : [])
    } catch {
      setModuleConfig(fallbackConfig)
      setApiItems([])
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
    const item = apiItems.find((entry) => entry.idbend === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const numericId = Number(rowId)
    if (Number.isNaN(numericId)) return
    if (!window.confirm('Hapus data bendahara ini?')) return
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
          title={`Input Data ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  ID Pegawai
                </label>
                <select
                  value={formState.idpegawai}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idpegawai: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih pegawai</option>
                  {pegawaiList.map((pegawai) => (
                    <option
                      key={pegawai.idpegawai ?? ''}
                      value={String(pegawai.idpegawai ?? '')}
                    >
                      {`${pegawai.nip ?? ''} - ${pegawai.nama ?? ''} - ${
                        pegawai.jabatan ?? ''
                      }`.trim()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  ID Bank
                </label>
                <select
                  value={formState.idbank}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idbank: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih bank</option>
                  {bankList.map((bank) => (
                    <option key={bank.idbank ?? ''} value={String(bank.idbank ?? '')}>
                      {`${bank.kodebank ?? ''} - ${bank.namabank ?? ''}`.trim()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Nama Rekening
                </label>
                <input
                  type="text"
                  value={formState.namarek}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, namarek: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama rekening"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  No. Rekening
                </label>
                <input
                  type="text"
                  value={formState.norek}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, norek: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nomor rekening"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Jenis Bendahara
                </label>
                <select
                  value={formState.jnsbend}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, jnsbend: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih jenis bendahara</option>
                  <option value="1">1. Bendahara Penerimaan</option>
                  <option value="2">2. Bendahara Penerimaan Pembantu</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Jabatan
                </label>
                <input
                  type="text"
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
                  Pangkat
                </label>
                <input
                  type="text"
                  value={formState.pangkat}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, pangkat: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan pangkat"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  User Id
                </label>
                <input
                  type="text"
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
                  Koordinator
                </label>
                <select
                  value={formState.koordinator}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, koordinator: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih koordinator</option>
                  {uptList.map((upt) => (
                    <option key={upt.idupt ?? ''} value={String(upt.idupt ?? '')}>
                      {`${upt.kdupt ?? ''} - ${upt.nmupt ?? ''}`.trim()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  ID Rekening
                </label>
                <select
                  value={formState.idrekening}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idrekening: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih rekening</option>
                  {reknrcList.map((item) => (
                    <option key={item.idreknrc ?? ''} value={String(item.idreknrc ?? '')}>
                      {item.nmrek ?? item.kdreknrc ?? String(item.idreknrc ?? '')}
                    </option>
                  ))}
                </select>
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
                  Keterangan
                </label>
                <input
                  type="text"
                  value={formState.ket}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, ket: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan keterangan"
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
              placeholder={`Cari data ${title}...`}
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
            Sama persis
          </label>
        </div>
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
              {currentItems.map((item, idx) => {
                const rowId = String(item.id ?? '')
                return (
                  <tr
                    key={String(item.id ?? `${item.namarek}-${idx}`)}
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
              Prev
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
              Next
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
