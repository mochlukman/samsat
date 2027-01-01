import { Pencil } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { getStoredAuth } from '../../../Api/appuser'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import type { MasterKecamatan } from '../../../Api/masterkecamatan'
import type { MasterKelurahan } from '../../../Api/masterkelurahan'
import type { MasterRt } from '../../../Api/masterrt'
import type { MasterRw } from '../../../Api/masterrw'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type InfoPemdaItem = {
  propid?: number | string | null
}

type KabKotaApiItem = MasterKabKota & {
  propid?: number | string | null
}

type WilayahTab = 'rw' | 'rt'
type ViewMode = 'list' | 'form'

type WilayahRow = {
  id: string
  editId: string
  kabkota: string
  kecamatan: string
  kelurahan: string
  rw: string
  rt: string
  status: string
}

type FormStateRw = {
  idkelurahan: string
  kdrw: string
  status: string
}

type FormStateRt = {
  idrw: string
  kdrt: string
  status: string
}

type ColumnDef = {
  key: keyof WilayahRow | 'edit'
  label: string
  align?: 'center'
}

const title = 'Wilayah (Prov s.d RT)'
const infoPemdaApiUrl = '/api/v1/infopemda/propid'
const kecamatanApiUrl = '/api/v1/masterkecamatan/'
const kelurahanApiUrl = '/api/v1/masterkelurahan/'
const rwApiUrl = '/api/v1/masterrw/'
const rtApiUrl = '/api/v1/masterrt/'
const pageLimit = 200

const rwColumns: ColumnDef[] = [
  { key: 'kabkota', label: 'Kab/Kota' },
  { key: 'kecamatan', label: 'Kecamatan' },
  { key: 'kelurahan', label: 'Kelurahan' },
  { key: 'rw', label: 'RW', align: 'center' },
  { key: 'status', label: 'Status', align: 'center' },
  { key: 'edit', label: 'Edit', align: 'center' },
]

const rtColumns: ColumnDef[] = [
  { key: 'kabkota', label: 'Kab/Kota' },
  { key: 'kecamatan', label: 'Kecamatan' },
  { key: 'kelurahan', label: 'Kelurahan' },
  { key: 'rw', label: 'RW', align: 'center' },
  { key: 'rt', label: 'RT', align: 'center' },
  { key: 'status', label: 'Status', align: 'center' },
  { key: 'edit', label: 'Edit', align: 'center' },
]

const formatStatus = (value?: string | number | null) => {
  if (value === '1' || value === 1 || value === 'Aktif') return 'Aktif'
  if (value === '0' || value === 0 || value === 'Non Aktif') return 'Non Aktif'
  return value ? String(value) : ''
}

const getKabKotaProvId = (item: KabKotaApiItem) => {
  if (item.propid !== undefined && item.propid !== null) return String(item.propid)
  if (item.idprovinsi !== undefined && item.idprovinsi !== null) return String(item.idprovinsi)
  return ''
}

const getKabKotaLabel = (item?: KabKotaApiItem) => {
  if (!item) return ''
  const parts = [item.kdkabkota, item.nmkabkota].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : String(item.idkabkota ?? '')
}

const getKecamatanLabel = (item?: MasterKecamatan) => {
  if (!item) return ''
  const parts = [item.kdkecamatan, item.nmkecamatan].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : String(item.idkecamatan ?? '')
}

const getKelurahanLabel = (item?: MasterKelurahan) => {
  if (!item) return ''
  const parts = [item.kdkelurahan, item.nmkelurahan].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : String(item.idkelurahan ?? '')
}

const getRwLabel = (item?: MasterRw | null) => {
  if (!item) return ''
  const value = item.kdrw ?? item.idrw
  return value !== undefined && value !== null ? String(value) : ''
}

const getRtLabel = (item?: MasterRt | null) => {
  if (!item) return ''
  const value = item.kdrt ?? item.idrt
  return value !== undefined && value !== null ? String(value) : ''
}

const formatRwDisplay = (value: string) => {
  if (!value) return ''
  const trimmed = value.trim()
  const normalized = /^\d+$/.test(trimmed) ? trimmed.padStart(3, '0') : trimmed
  return `RW.${normalized}`
}

const formatRtDisplay = (value: string) => {
  if (!value) return ''
  const trimmed = value.trim()
  const normalized = /^\d+$/.test(trimmed) ? trimmed.padStart(3, '0') : trimmed
  return `RT.${normalized}`
}

const buildRwItemUrl = (id: string) => joinUrl(rwApiUrl, `${encodeURIComponent(id)}/`)
const buildRtItemUrl = (id: string) => joinUrl(rtApiUrl, `${encodeURIComponent(id)}/`)

const toNumberOrNull = (value: string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const getAuthHeaders = () => {
  const auth = getStoredAuth()
  if (!auth) return undefined
  return { Authorization: `${auth.tokenType || 'bearer'} ${auth.token}` }
}

const fetchAllPages = async <T,>(
  fetchPage: (page: number, limit: number) => Promise<{ total: number; items: T[] }>,
  limit = pageLimit,
): Promise<T[]> => {
  const items: T[] = []
  let page = 1
  while (true) {
    const response = await fetchPage(page, limit)
    const batch = Array.isArray(response.items) ? response.items : []
    items.push(...batch)
    if (batch.length === 0) break
    if (typeof response.total === 'number' && items.length >= response.total) break
    page += 1
    if (page > 1000) break
  }
  return items
}

const buildQueryUrl = (baseUrl: string, params: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })
  return query.size ? `${baseUrl}?${query.toString()}` : baseUrl
}

const unwrapList = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const keys = ['data', 'results', 'items', 'value', 'payload'] as const
    for (const key of keys) {
      const value = (payload as Record<string, unknown>)[key]
      if (Array.isArray(value)) return value as T[]
    }
  }
  return []
}

export const SetupWilayahPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [activeTab, setActiveTab] = useState<WilayahTab>('rw')
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'rw',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [allKabKotaList, setAllKabKotaList] = useState<KabKotaApiItem[]>([])
  const [kecamatanList, setKecamatanList] = useState<MasterKecamatan[]>([])
  const [kelurahanList, setKelurahanList] = useState<MasterKelurahan[]>([])
  const [rwList, setRwList] = useState<MasterRw[]>([])
  const [rtList, setRtList] = useState<MasterRt[]>([])
  const [propid, setPropid] = useState('')
  const [selectedKabKota, setSelectedKabKota] = useState('')
  const [selectedKecamatan, setSelectedKecamatan] = useState('')
  const [selectedKelurahan, setSelectedKelurahan] = useState('')
  const [selectedRw, setSelectedRw] = useState('')
  const [selectedRt, setSelectedRt] = useState('')
  const [rwFormState, setRwFormState] = useState<FormStateRw>({
    idkelurahan: '',
    kdrw: '',
    status: '1',
  })
  const [rtFormState, setRtFormState] = useState<FormStateRt>({
    idrw: '',
    kdrt: '',
    status: '1',
  })

  useEffect(() => {
    setSortConfig({
      key: activeTab === 'rw' ? 'rw' : 'rt',
      direction: 'asc',
    })
    setCurrentPage(1)
    setViewMode('list')
    setEditingId(null)
    setSubmitError(null)
    if (activeTab === 'rw') setSelectedRt('')
  }, [activeTab])

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      try {
        const headers = getAuthHeaders()
        const [pemdaData, kabData] = await Promise.all([
          apiFetchJson<InfoPemdaItem | InfoPemdaItem[]>(infoPemdaApiUrl, { headers }),
          fetchAllPages<MasterKabKota>((page, limit) =>
            masterKabKotaApi.dropdown({ page, limit }),
          ),
        ])

        if (!isMounted) return
        const pemdaItem = Array.isArray(pemdaData) ? pemdaData[0] ?? null : pemdaData
        const nextPropid =
          pemdaItem?.propid !== undefined && pemdaItem?.propid !== null
            ? String(pemdaItem.propid)
            : ''

        setPropid(nextPropid)
        setAllKabKotaList(Array.isArray(kabData) ? kabData : [])
        setKecamatanList([])
        setKelurahanList([])
        setRwList([])
        setRtList([])
      } catch {
        if (!isMounted) return
        setPropid('')
        setAllKabKotaList([])
        setKecamatanList([])
        setKelurahanList([])
        setRwList([])
        setRtList([])
      }
    }

    void load()
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadKecamatan = async () => {
      if (!selectedKabKota) {
        setKecamatanList([])
        return
      }
      try {
        const headers = getAuthHeaders()
        const url = buildQueryUrl(kecamatanApiUrl, { idkabkota: selectedKabKota })
        const data = await apiFetchJson<unknown>(url, { headers, signal: controller.signal })
        if (!isMounted) return
        setKecamatanList(unwrapList<MasterKecamatan>(data))
      } catch {
        if (!isMounted) return
        setKecamatanList([])
      }
    }

    void loadKecamatan()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [selectedKabKota])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadKelurahan = async () => {
      if (!selectedKecamatan) {
        setKelurahanList([])
        return
      }
      try {
        const headers = getAuthHeaders()
        const url = buildQueryUrl(kelurahanApiUrl, { idkecamatan: selectedKecamatan })
        const data = await apiFetchJson<unknown>(url, { headers, signal: controller.signal })
        if (!isMounted) return
        setKelurahanList(unwrapList<MasterKelurahan>(data))
      } catch {
        if (!isMounted) return
        setKelurahanList([])
      }
    }

    void loadKelurahan()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [selectedKecamatan])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadRw = async () => {
      if (!selectedKelurahan) {
        setRwList([])
        return
      }
      try {
        const headers = getAuthHeaders()
        const url = buildQueryUrl(rwApiUrl, { idkelurahan: selectedKelurahan })
        const data = await apiFetchJson<unknown>(url, { headers, signal: controller.signal })
        if (!isMounted) return
        setRwList(unwrapList<MasterRw>(data))
      } catch {
        if (!isMounted) return
        setRwList([])
      }
    }

    void loadRw()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [selectedKelurahan, reloadToken])

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const loadRt = async () => {
      if (!selectedRw) {
        setRtList([])
        return
      }
      try {
        const headers = getAuthHeaders()
        const url = buildQueryUrl(rtApiUrl, { idrw: selectedRw })
        const data = await apiFetchJson<unknown>(url, { headers, signal: controller.signal })
        if (!isMounted) return
        setRtList(unwrapList<MasterRt>(data))
      } catch {
        if (!isMounted) return
        setRtList([])
      }
    }

    void loadRt()
    return () => {
      isMounted = false
      controller.abort()
    }
  }, [selectedRw, reloadToken])

  const kabKotaOptions = useMemo(() => {
    const list = (propid
      ? allKabKotaList.filter((item) => getKabKotaProvId(item) === propid)
      : allKabKotaList
    ).slice()
    list.sort((a, b) => String(a.nmkabkota ?? '').localeCompare(String(b.nmkabkota ?? '')))
    return list
  }, [allKabKotaList, propid])

  useEffect(() => {
    if (kabKotaOptions.length === 0) {
      setSelectedKabKota('')
      return
    }
    const hasCurrent = kabKotaOptions.some(
      (item) => String(item.idkabkota ?? '') === selectedKabKota,
    )
    if (!hasCurrent) {
      setSelectedKabKota(String(kabKotaOptions[0]?.idkabkota ?? ''))
    }
  }, [kabKotaOptions, selectedKabKota])

  const kecamatanOptions = useMemo(() => {
    const list = kecamatanList.filter((item) =>
      selectedKabKota ? String(item.idkabkota ?? '') === selectedKabKota : true,
    )
    list.sort((a, b) => String(a.nmkecamatan ?? '').localeCompare(String(b.nmkecamatan ?? '')))
    return list
  }, [kecamatanList, selectedKabKota])

  useEffect(() => {
    if (!selectedKabKota || kecamatanOptions.length === 0) {
      setSelectedKecamatan('')
      return
    }
    const hasCurrent = kecamatanOptions.some(
      (item) => String(item.idkecamatan ?? '') === selectedKecamatan,
    )
    if (!hasCurrent) {
      setSelectedKecamatan(String(kecamatanOptions[0]?.idkecamatan ?? ''))
    }
  }, [kecamatanOptions, selectedKabKota, selectedKecamatan])

  const kelurahanOptions = useMemo(() => {
    const list = kelurahanList.filter((item) =>
      selectedKecamatan ? String(item.idkecamatan ?? '') === selectedKecamatan : true,
    )
    list.sort((a, b) => String(a.nmkelurahan ?? '').localeCompare(String(b.nmkelurahan ?? '')))
    return list
  }, [kelurahanList, selectedKecamatan])

  useEffect(() => {
    if (!selectedKecamatan || kelurahanOptions.length === 0) {
      setSelectedKelurahan('')
      return
    }
    const hasCurrent = kelurahanOptions.some(
      (item) => String(item.idkelurahan ?? '') === selectedKelurahan,
    )
    if (!hasCurrent) {
      setSelectedKelurahan(String(kelurahanOptions[0]?.idkelurahan ?? ''))
    }
  }, [kelurahanOptions, selectedKecamatan, selectedKelurahan])

  const rwOptions = useMemo(() => {
    const list = rwList.filter((item) =>
      selectedKelurahan ? String(item.idkelurahan ?? '') === selectedKelurahan : true,
    )
    list.sort((a, b) =>
      String(a.kdrw ?? a.idrw ?? '').localeCompare(String(b.kdrw ?? b.idrw ?? '')),
    )
    return list
  }, [rwList, selectedKelurahan])

  useEffect(() => {
    if (!selectedKelurahan || rwOptions.length === 0) {
      setSelectedRw('')
      return
    }
    const hasCurrent = rwOptions.some((item) => String(item.idrw ?? '') === selectedRw)
    if (!hasCurrent) {
      setSelectedRw(String(rwOptions[0]?.idrw ?? ''))
    }
  }, [rwOptions, selectedKelurahan, selectedRw])

  const rtOptions = useMemo(() => {
    const list = rtList.filter((item) =>
      selectedRw ? String(item.idrw ?? '') === selectedRw : true,
    )
    list.sort((a, b) =>
      String(a.kdrt ?? a.idrt ?? '').localeCompare(String(b.kdrt ?? b.idrt ?? '')),
    )
    return list
  }, [rtList, selectedRw])

  useEffect(() => {
    if (!selectedRw || rtOptions.length === 0) {
      setSelectedRt('')
      return
    }
    const hasCurrent = rtOptions.some((item) => String(item.idrt ?? '') === selectedRt)
    if (!hasCurrent) {
      setSelectedRt(String(rtOptions[0]?.idrt ?? ''))
    }
  }, [rtOptions, selectedRw, selectedRt])

  const selectedKabKotaLabel = useMemo(
    () =>
      getKabKotaLabel(
        kabKotaOptions.find((item) => String(item.idkabkota ?? '') === selectedKabKota),
      ),
    [kabKotaOptions, selectedKabKota],
  )

  const selectedKecamatanLabel = useMemo(
    () =>
      getKecamatanLabel(
        kecamatanOptions.find((item) => String(item.idkecamatan ?? '') === selectedKecamatan),
      ),
    [kecamatanOptions, selectedKecamatan],
  )

  const selectedKelurahanLabel = useMemo(
    () =>
      getKelurahanLabel(
        kelurahanOptions.find((item) => String(item.idkelurahan ?? '') === selectedKelurahan),
      ),
    [kelurahanOptions, selectedKelurahan],
  )

  const rwLabelById = useMemo(() => {
    const map = new Map<string, string>()
    rwOptions.forEach((item) => map.set(String(item.idrw ?? ''), getRwLabel(item)))
    return map
  }, [rwOptions])

  const rwRows = useMemo<WilayahRow[]>(
    () =>
      rwOptions
        .filter((item) => (selectedRw ? String(item.idrw ?? '') === selectedRw : true))
        .map((item) => ({
          id: `rw-${String(item.idrw ?? '')}`,
          editId: String(item.idrw ?? ''),
          kabkota: selectedKabKotaLabel,
          kecamatan: selectedKecamatanLabel,
          kelurahan: selectedKelurahanLabel,
          rw: getRwLabel(item),
          rt: '',
          status: formatStatus(item.status),
        })),
    [
      rwOptions,
      selectedRw,
      selectedKabKotaLabel,
      selectedKecamatanLabel,
      selectedKelurahanLabel,
    ],
  )

  const rtRows = useMemo<WilayahRow[]>(
    () =>
      rtOptions
        .filter((item) => (selectedRt ? String(item.idrt ?? '') === selectedRt : true))
        .map((item) => {
          const rwId = String(item.idrw ?? '')
          return {
            id: `rt-${String(item.idrt ?? '')}`,
            editId: String(item.idrt ?? ''),
            kabkota: selectedKabKotaLabel,
            kecamatan: selectedKecamatanLabel,
            kelurahan: selectedKelurahanLabel,
            rw: rwLabelById.get(rwId) ?? rwId,
            rt: getRtLabel(item),
            status: formatStatus(item.status),
          }
        }),
    [
      rtOptions,
      selectedRt,
      selectedKabKotaLabel,
      selectedKecamatanLabel,
      selectedKelurahanLabel,
      rwLabelById,
    ],
  )

  const dataList = activeTab === 'rw' ? rwRows : rtRows
  const activeColumns = activeTab === 'rw' ? rwColumns : rtColumns

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc'
    setSortConfig({ key, direction })
  }

  const normalizedData = useMemo(() => {
    const sorted = [...dataList]
    if (sortConfig.key) {
      sorted.sort((a, b) => {
        const sortKey = sortConfig.key as keyof WilayahRow
        const left = a[sortKey]
        const right = b[sortKey]
        if (left === right) return 0
        if (left === undefined || left === null || left === '') return 1
        if (right === undefined || right === null || right === '') return -1
        return left < right
          ? sortConfig.direction === 'asc'
            ? -1
            : 1
          : sortConfig.direction === 'asc'
            ? 1
            : -1
      })
    }
    return sorted
  }, [dataList, sortConfig])

  const isShowAll = itemsPerPage === 0
  const indexOfLastItem = isShowAll ? normalizedData.length : currentPage * itemsPerPage
  const indexOfFirstItem = isShowAll ? 0 : indexOfLastItem - itemsPerPage
  const currentItems = normalizedData.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = isShowAll ? 1 : Math.ceil(normalizedData.length / itemsPerPage)

  const visiblePages = useMemo(() => {
    const maxVisible = 3
    if (totalPages <= maxVisible) return Array.from({ length: totalPages }, (_, idx) => idx + 1)
    const start = Math.min(Math.max(1, currentPage - 1), totalPages - (maxVisible - 1))
    return Array.from({ length: maxVisible }, (_, idx) => start + idx)
  }, [currentPage, totalPages])

  const handleAdd = () => {
    setSubmitError(null)
    setEditingId(null)
    if (activeTab === 'rw') {
      if (!selectedKelurahan) {
        setSubmitError('Pilih Kab/Kota, Kecamatan, dan Kelurahan terlebih dahulu.')
        return
      }
      setRwFormState({ idkelurahan: selectedKelurahan, kdrw: '', status: '1' })
    } else {
      if (!selectedRw) {
        setSubmitError('Pilih Kab/Kota, Kecamatan, Kelurahan, dan RW terlebih dahulu.')
        return
      }
      setRtFormState({ idrw: selectedRw, kdrt: '', status: '1' })
    }
    setViewMode('form')
  }

  const handleEdit = (id: string) => {
    setSubmitError(null)
    setEditingId(id)
    if (activeTab === 'rw') {
      const item = rwOptions.find((rw) => String(rw.idrw ?? '') === id)
      if (!item) return
      setRwFormState({
        idkelurahan: String(item.idkelurahan ?? selectedKelurahan),
        kdrw: getRwLabel(item),
        status: item.status !== undefined && item.status !== null ? String(item.status) : '1',
      })
    } else {
      const item = rtOptions.find((rt) => String(rt.idrt ?? '') === id)
      if (!item) return
      setRtFormState({
        idrw: String(item.idrw ?? selectedRw),
        kdrt: getRtLabel(item),
        status: item.status !== undefined && item.status !== null ? String(item.status) : '1',
      })
    }
    setViewMode('form')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      if (activeTab === 'rw') {
        const idkelurahan = toNumberOrNull(rwFormState.idkelurahan)
        const kdrw = rwFormState.kdrw.trim()
        if (idkelurahan === null || !kdrw) {
          setSubmitError('Kelurahan dan RW wajib diisi.')
          setIsSubmitting(false)
          return
        }
        const payload = { idkelurahan, kdrw, status: rwFormState.status }
        if (editingId) {
          await apiFetchJson<void>(buildRwItemUrl(editingId), {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        } else {
          await apiFetchJson<void>(rwApiUrl, {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        }
      } else {
        const idrw = toNumberOrNull(rtFormState.idrw)
        const kdrt = rtFormState.kdrt.trim()
        if (idrw === null || !kdrt) {
          setSubmitError('RW dan RT wajib diisi.')
          setIsSubmitting(false)
          return
        }
        const payload = { idrw, kdrt, status: rtFormState.status }
        if (editingId) {
          await apiFetchJson<void>(buildRtItemUrl(editingId), {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        } else {
          await apiFetchJson<void>(rtApiUrl, {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        }
      }

      setReloadToken((prev) => prev + 1)
      setViewMode('list')
      setCurrentPage(1)
      setEditingId(null)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menyimpan data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (viewMode === 'form') {
    const isEditing = Boolean(editingId)
    const parentLabel =
      activeTab === 'rw'
        ? selectedKelurahanLabel || '-'
        : formatRwDisplay(rwLabelById.get(rtFormState.idrw) ?? '')

    return (
      <div className="space-y-6">
        <SectionCard
          title={`${isEditing ? 'Edit' : 'Tambah'} ${activeTab === 'rw' ? 'RW' : 'RT'}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-300' : 'text-gray-600'
                  }`}
                >
                  {activeTab === 'rw' ? 'Kelurahan' : 'RW'}
                </label>
                <input
                  type="text"
                  value={parentLabel || '-'}
                  readOnly
                  className={`w-full p-2 rounded border outline-none ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-gray-100 border-gray-300 text-gray-700'
                  }`}
                />
              </div>

              <div className="space-y-2">
                <label
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-300' : 'text-gray-600'
                  }`}
                >
                  {activeTab === 'rw' ? 'RW' : 'RT'}
                </label>
                <input
                  type="text"
                  value={activeTab === 'rw' ? rwFormState.kdrw : rtFormState.kdrt}
                  onChange={(event) => {
                    if (activeTab === 'rw') {
                      setRwFormState((prev) => ({ ...prev, kdrw: event.target.value }))
                    } else {
                      setRtFormState((prev) => ({ ...prev, kdrt: event.target.value }))
                    }
                  }}
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300 text-gray-700'
                  }`}
                  placeholder="Contoh: 001"
                />
              </div>

              <div className="space-y-2">
                <label
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-300' : 'text-gray-600'
                  }`}
                >
                  Status
                </label>
                <select
                  value={activeTab === 'rw' ? rwFormState.status : rtFormState.status}
                  onChange={(event) => {
                    if (activeTab === 'rw') {
                      setRwFormState((prev) => ({ ...prev, status: event.target.value }))
                    } else {
                      setRtFormState((prev) => ({ ...prev, status: event.target.value }))
                    }
                  }}
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300 text-gray-700'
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
                Keluar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors disabled:opacity-70"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Data'}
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
        className={`flex flex-wrap gap-2 border-b pb-2 ${
          isDarkMode ? 'border-slate-700' : 'border-gray-200'
        }`}
        role="tablist"
        aria-label="Wilayah RW RT"
      >
        {[
          { id: 'rw' as const, label: 'RW' },
          { id: 'rt' as const, label: 'RT' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
              activeTab === tab.id
                ? 'border-blue-500 text-blue-600'
                : isDarkMode
                  ? 'border-slate-700 text-slate-400 hover:text-slate-200'
                  : 'border-gray-200 text-gray-400 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {submitError ? <div className="text-sm text-red-500 font-semibold">{submitError}</div> : null}

      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex flex-wrap gap-2 w-full sm:w-auto items-center">
          <select
            value={selectedKabKota}
            onChange={(event) => {
              setSelectedKabKota(event.target.value)
              setSelectedKecamatan('')
              setSelectedKelurahan('')
              setSelectedRw('')
              setSelectedRt('')
              setKecamatanList([])
              setKelurahanList([])
              setRwList([])
              setRtList([])
              setCurrentPage(1)
            }}
            className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <option value="">Kab/Kota</option>
            {kabKotaOptions.map((item) => (
              <option key={item.idkabkota ?? ''} value={String(item.idkabkota ?? '')}>
                {getKabKotaLabel(item)}
              </option>
            ))}
          </select>
          <select
            value={selectedKecamatan}
            onChange={(event) => {
              setSelectedKecamatan(event.target.value)
              setSelectedKelurahan('')
              setSelectedRw('')
              setSelectedRt('')
              setKelurahanList([])
              setRwList([])
              setRtList([])
              setCurrentPage(1)
            }}
            className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <option value="">Kecamatan</option>
            {kecamatanOptions.map((item) => (
              <option key={item.idkecamatan ?? ''} value={String(item.idkecamatan ?? '')}>
                {getKecamatanLabel(item)}
              </option>
            ))}
          </select>
          <select
            value={selectedKelurahan}
            onChange={(event) => {
              setSelectedKelurahan(event.target.value)
              setSelectedRw('')
              setSelectedRt('')
              setRwList([])
              setRtList([])
              setCurrentPage(1)
            }}
            className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <option value="">Kelurahan</option>
            {kelurahanOptions.map((item) => (
              <option key={item.idkelurahan ?? ''} value={String(item.idkelurahan ?? '')}>
                {getKelurahanLabel(item)}
              </option>
            ))}
          </select>
          <select
            value={selectedRw}
            onChange={(event) => {
              setSelectedRw(event.target.value)
              setSelectedRt('')
              setRtList([])
              setCurrentPage(1)
            }}
            className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <option value="">RW</option>
            {rwOptions.map((item) => (
              <option key={item.idrw ?? ''} value={String(item.idrw ?? '')}>
                {formatRwDisplay(getRwLabel(item))}
              </option>
            ))}
          </select>
          {activeTab === 'rt' ? (
            <select
              value={selectedRt}
              onChange={(event) => {
                setSelectedRt(event.target.value)
                setCurrentPage(1)
              }}
              className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-white border-gray-300 text-gray-700'
              }`}
            >
              <option value="">RT</option>
              {rtOptions.map((item) => (
                <option key={item.idrt ?? ''} value={String(item.idrt ?? '')}>
                  {formatRtDisplay(getRtLabel(item))}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors"
        >
          Tambah Data
        </button>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={`Manajemen data ${activeTab === 'rw' ? 'RW' : 'RT'} aktif`}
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
              <option value={50}>50</option>
              <option value={0}>All</option>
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
                {activeColumns.map((col) =>
                  col.key === 'edit' ? (
                    <th
                      key={col.key}
                      className={`px-6 py-3 text-xs font-bold uppercase tracking-wider ${
                        col.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ) : (
                    <SortableHeader
                      key={col.key}
                      className={col.align === 'center' ? 'text-center' : ''}
                      label={col.label}
                      sortKey={col.key}
                      currentSort={sortConfig}
                      onSort={handleSort}
                    />
                  ),
                )}
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeColumns.length}
                    className={`px-6 py-6 text-center text-sm ${
                      isDarkMode ? 'text-gray-400' : 'text-gray-500'
                    }`}
                  >
                    {!selectedKabKota
                      ? 'Pilih Kab/Kota terlebih dahulu.'
                      : activeTab === 'rw'
                        ? 'Tidak ada data RW.'
                        : 'Tidak ada data RT.'}
                  </td>
                </tr>
              ) : (
                currentItems.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                  >
                    {activeColumns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-6 py-4 ${
                          col.align === 'center' ? 'text-center' : ''
                        } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                      >
                        {col.key === 'edit' ? (
                          <button
                            type="button"
                            onClick={() => handleEdit(item.editId)}
                            className={`inline-flex items-center justify-center rounded-md border px-2 py-1 text-xs font-semibold ${
                              isDarkMode
                                ? 'border-slate-500 text-yellow-300 hover:bg-slate-600'
                                : 'border-gray-300 text-yellow-600 hover:bg-gray-100'
                            }`}
                            title="Edit"
                          >
                            <Pencil size={14} />
                          </button>
                        ) : (
                          <span>{String(item[col.key as keyof WilayahRow] ?? '')}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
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
            {Math.min(indexOfLastItem, normalizedData.length)} dari {normalizedData.length}{' '}
            data
          </span>
          <div className="flex gap-1 items-center">
            {isShowAll ? (
              <span className="text-xs text-gray-500 font-medium">Semua data ditampilkan</span>
            ) : (
              <>
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-1 text-xs font-bold rounded border ${
                    isDarkMode
                      ? 'border-slate-600 text-gray-400'
                      : 'border-gray-300 text-gray-600'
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
                  disabled={currentPage === totalPages || totalPages === 0}
                  className={`px-3 py-1 text-xs font-bold rounded border ${
                    isDarkMode
                      ? 'border-slate-600 text-gray-400'
                      : 'border-gray-300 text-gray-600'
                  } disabled:opacity-50`}
                >
                  Next
                </button>
              </>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
