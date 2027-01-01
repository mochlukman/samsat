import { ChevronDown, ChevronRight, Edit, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type TargetPendapatanItem = {
  idtargetd?: number | string | null
  idtargetpendapatan?: number | string | null
  idtarget?: number | string | null
  id?: number | string | null
  targetpendapatanid?: number | string | null
  targetid?: number | string | null
  target_pendapatan_id?: number | string | null
  id_target_pendapatan?: number | string | null
  idjnsd?: number | string | null
  idrekd?: number | string | null
  target?: number | string | null
  targetnilai?: number | string | null
  nominaltarget?: number | string | null
  jumlahtarget?: number | string | null
  nilai?: number | string | null
  tahun?: number | string | null
  thn?: number | string | null
  tahunanggaran?: number | string | null
  status?: string | number | null
}

type MasterRekdItem = {
  idrekd?: number | string | null
  kdrek?: string | null
  kdrekd?: string | null
  koderek?: string | null
  kdrekening?: string | null
  nmrek?: string | null
  namarek?: string | null
  namarekening?: string | null
  mtglevel?: number | string | null
}

type TargetRow = {
  id: string
  idrekd: string
  kodeRekening: string
  namaRekening: string
  target: string
  tahun: string
}

type FormState = {
  idrekd: string
  target: string
  tahun: string
  status: string
}

type RekeningLookupNode = {
  key: string
  idrekd: string
  kode: string
  nama: string
  level: number
  children: RekeningLookupNode[]
}

const title = 'Target APBD'
const targetApiUrl = '/api/v1/targetpendapatan/'
const masterRekdApiUrl = '/api/v1/masterrekd/'
const LOOKUP_AUTO_EXPAND_LEVEL = 1
const currentYear = new Date().getFullYear()
const yearOptions = [currentYear - 1, currentYear, currentYear + 1]

const unwrapList = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const keys = ['data', 'results', 'items', 'value', 'payload'] as const
    for (const key of keys) {
      const value = (payload as Record<string, unknown>)[key]
      if (Array.isArray(value)) return value as T[]
      if (value && typeof value === 'object') {
        const nested = unwrapList<T>(value)
        if (nested.length > 0) return nested
      }
    }
  }
  return []
}

const toKey = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

const toNumericString = (value: string | number | null | undefined) => {
  const key = toKey(value)
  if (!key) return ''
  if (!/^\d+$/.test(key)) return key
  const trimmed = key.replace(/^0+/, '')
  return trimmed || '0'
}

const toNumberOrNull = (value: string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const formatNumber = (value: string | number | null | undefined) => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return toKey(value)
  return new Intl.NumberFormat('id-ID').format(parsed)
}

const getTargetId = (item: TargetPendapatanItem) =>
  toNumericString(
    item.idtargetd ??
      item.idtargetpendapatan ??
      item.idtarget ??
      item.targetpendapatanid ??
      item.targetid ??
      item.target_pendapatan_id ??
      item.id_target_pendapatan ??
      item.id,
  )

const buildTargetItemUrl = (baseUrl: string, id: string) =>
  joinUrl(baseUrl, `${encodeURIComponent(id)}/`)

const getTargetValue = (item: TargetPendapatanItem) =>
  toKey(item.target ?? item.targetnilai ?? item.nominaltarget ?? item.jumlahtarget ?? item.nilai)

const getTahunValue = (item: TargetPendapatanItem) =>
  toKey(item.tahun ?? item.thn ?? item.tahunanggaran)

const getRekdKode = (item?: MasterRekdItem) =>
  toKey(item?.kdrek ?? item?.kdrekd ?? item?.koderek ?? item?.kdrekening) ||
  toNumericString(item?.idrekd)

const getRekdNama = (item?: MasterRekdItem) =>
  toKey(item?.nmrek ?? item?.namarek ?? item?.namarekening)

const getRekdLevel = (item?: MasterRekdItem) => {
  const levelFromCode = getRekdKode(item)
    .split('.')
    .filter(Boolean).length
  if (levelFromCode > 0) return Math.max(0, levelFromCode - 1)

  const parsed = Number(item?.mtglevel)
  if (Number.isFinite(parsed) && parsed > 0) return Math.max(0, parsed - 1)
  return 0
}

const getParentKode = (kode: string) => {
  const normalized = kode.trim()
  if (!normalized) return ''
  if (!normalized.includes('.')) return ''
  const parts = normalized.split('.').filter(Boolean)
  if (parts.length <= 1) return ''
  return parts.slice(0, -1).join('.')
}

const sortTreeNodes = (nodes: RekeningLookupNode[]): RekeningLookupNode[] => {
  const sorted = [...nodes].sort((a, b) =>
    a.kode.localeCompare(b.kode, undefined, { numeric: true, sensitivity: 'base' }),
  )
  return sorted.map((node) => ({
    ...node,
    children: sortTreeNodes(node.children),
  }))
}

const buildRekeningTree = (items: MasterRekdItem[]) => {
  const nodeMap = new Map<string, RekeningLookupNode>()

  items.forEach((item) => {
    const idrekd = toNumericString(item.idrekd)
    const kode = getRekdKode(item) || idrekd
    const nama = getRekdNama(item)
    if (!idrekd) return

    nodeMap.set(kode, {
      key: kode,
      idrekd,
      kode,
      nama,
      level: getRekdLevel(item),
      children: [],
    })
  })

  const roots: RekeningLookupNode[] = []
  nodeMap.forEach((node) => {
    const parentKode = getParentKode(node.kode)
    const parent = parentKode ? nodeMap.get(parentKode) : undefined
    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  })

  return sortTreeNodes(roots)
}

const filterRekeningTree = (nodes: RekeningLookupNode[], query: string): RekeningLookupNode[] => {
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) return nodes

  const walk = (node: RekeningLookupNode): RekeningLookupNode | null => {
    const children = node.children
      .map(walk)
      .filter((child): child is RekeningLookupNode => Boolean(child))
    const label = `${node.kode} ${node.nama}`.toLowerCase()
    const matched = label.includes(normalizedQuery)
    if (!matched && children.length === 0) return null
    return { ...node, children }
  }

  return nodes
    .map(walk)
    .filter((node): node is RekeningLookupNode => Boolean(node))
}

const collectExpandedKeysByLevel = (
  nodes: RekeningLookupNode[],
  maxLevel: number,
): Record<string, boolean> => {
  const expanded: Record<string, boolean> = {}

  const walk = (node: RekeningLookupNode) => {
    if (node.level <= maxLevel && node.children.length > 0) {
      expanded[node.key] = true
    }
    node.children.forEach(walk)
  }

  nodes.forEach(walk)
  return expanded
}

const buildFormState = (item?: TargetPendapatanItem | null): FormState => ({
  idrekd: toNumericString(item?.idjnsd ?? item?.idrekd),
  target: getTargetValue(item ?? {}),
  tahun: getTahunValue(item ?? {}) || String(currentYear),
  status:
    item?.status !== undefined && item?.status !== null ? String(item.status) : '1',
})

const columns = [
  { key: 'kodeRekening', label: 'Kode Rekening' },
  { key: 'namaRekening', label: 'Nama Rekening' },
  { key: 'target', label: 'Target', align: 'center' as const },
  { key: 'tahun', label: 'Tahun', align: 'center' as const },
]

export const SetupTargetApbdPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'kodeRekening',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [targetItems, setTargetItems] = useState<TargetPendapatanItem[]>([])
  const [rekeningList, setRekeningList] = useState<MasterRekdItem[]>([])
  const [rekeningLookupOpen, setRekeningLookupOpen] = useState(false)
  const [rekeningLookupQuery, setRekeningLookupQuery] = useState('')
  const [expandedNodeKeys, setExpandedNodeKeys] = useState<Record<string, boolean>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const rekeningLookupRef = useRef<HTMLDivElement | null>(null)

  const rekeningById = useMemo(() => {
    const map = new Map<string, MasterRekdItem>()
    rekeningList.forEach((item) => {
      const key = toNumericString(item.idrekd)
      if (key) map.set(key, item)
    })
    return map
  }, [rekeningList])

  const rows = useMemo<TargetRow[]>(() => {
    return targetItems.map((item) => {
      const id = getTargetId(item)
      const idrekd = toNumericString(item.idjnsd ?? item.idrekd)
      const rekening = rekeningById.get(idrekd)
      const kodeRekening = getRekdKode(rekening)
      const namaRekening = getRekdNama(rekening)
      return {
        id,
        idrekd,
        kodeRekening,
        namaRekening,
        target: formatNumber(getTargetValue(item)),
        tahun: getTahunValue(item),
      }
    })
  }, [targetItems, rekeningById])

  const rekeningTree = useMemo(() => buildRekeningTree(rekeningList), [rekeningList])
  const filteredRekeningTree = useMemo(
    () => filterRekeningTree(rekeningTree, rekeningLookupQuery),
    [rekeningTree, rekeningLookupQuery],
  )
  const selectedRekening = useMemo(
    () => rekeningById.get(toNumericString(formState.idrekd)),
    [rekeningById, formState.idrekd],
  )
  const selectedRekeningLabel = useMemo(() => {
    if (!selectedRekening) return ''
    const kode = getRekdKode(selectedRekening)
    const nama = getRekdNama(selectedRekening)
    return [kode, nama].filter(Boolean).join(' - ')
  }, [selectedRekening])

  const openRekeningLookup = () => {
    setExpandedNodeKeys(collectExpandedKeysByLevel(rekeningTree, LOOKUP_AUTO_EXPAND_LEVEL))
    setRekeningLookupOpen(true)
  }

  const toggleRekeningLookup = () => {
    if (rekeningLookupOpen) {
      setRekeningLookupOpen(false)
      return
    }
    openRekeningLookup()
  }

  const sortedRows = useMemo(() => {
    const items = [...rows]
    const sortKey = sortConfig.key as keyof TargetRow
    items.sort((a, b) => {
      const left = a[sortKey] ?? ''
      const right = b[sortKey] ?? ''
      if (left === right) return 0
      return left < right
        ? sortConfig.direction === 'asc'
          ? -1
          : 1
        : sortConfig.direction === 'asc'
          ? 1
          : -1
    })
    return items
  }, [rows, sortConfig])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = sortedRows.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / itemsPerPage))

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

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc'
    setSortConfig({ key, direction })
  }

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    let nextLoadError: string | null = null

    try {
      const rekeningPayload = await apiFetchJson<unknown>(masterRekdApiUrl)
      setRekeningList(unwrapList<MasterRekdItem>(rekeningPayload))
    } catch (error) {
      nextLoadError =
        error instanceof Error ? error.message : 'Gagal memuat data rekening.'
      setRekeningList([])
    }

    try {
      const targetPayload = await apiFetchJson<unknown>(targetApiUrl)
      setTargetItems(unwrapList<TargetPendapatanItem>(targetPayload))
    } catch (error) {
      if (!nextLoadError) {
        nextLoadError =
          error instanceof Error ? error.message : 'Gagal memuat data Target APBD.'
      }
      setTargetItems([])
    } finally {
      setLoadError(nextLoadError)
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!rekeningLookupOpen) return

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (rekeningLookupRef.current && !rekeningLookupRef.current.contains(target)) {
        setRekeningLookupOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('touchstart', handleOutsideClick)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('touchstart', handleOutsideClick)
    }
  }, [rekeningLookupOpen])

  const editingItem = useMemo(
    () => targetItems.find((item) => getTargetId(item) === editingId) ?? null,
    [targetItems, editingId],
  )

  const handleAdd = () => {
    setEditingId(null)
    setFormState(buildFormState())
    setRekeningLookupOpen(false)
    setRekeningLookupQuery('')
    setExpandedNodeKeys({})
    setSubmitError(null)
    setViewMode('form')
  }

  const handleEdit = (id: string) => {
    const item = targetItems.find((entry) => getTargetId(entry) === id)
    setEditingId(id)
    setFormState(buildFormState(item))
    setRekeningLookupOpen(false)
    setRekeningLookupQuery('')
    setExpandedNodeKeys({})
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (id: string) => {
    if (!id) return
    if (!window.confirm('Hapus data Target APBD ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(buildTargetItemUrl(targetApiUrl, id), { method: 'DELETE' })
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

    const idrekd = toNumberOrNull(formState.idrekd)
    const target = toNumberOrNull(formState.target)
    const tahun = toNumberOrNull(formState.tahun)

    if (idrekd === null || target === null || tahun === null) {
      setSubmitError('Rekening, Target, dan Tahun wajib diisi dengan nilai valid.')
      return
    }

    const payload: Record<string, unknown> = {
      idjnsd: idrekd,
      idrekd,
      target,
      targetnilai: target,
      tahun,
      status: formState.status,
    }

    const isEditing = Boolean(editingId)
    if (isEditing && editingItem) {
      if (editingItem.idtargetd !== undefined && editingItem.idtargetd !== null) {
        payload.idtargetd = editingItem.idtargetd
      } else if (editingItem.idtargetpendapatan !== undefined && editingItem.idtargetpendapatan !== null) {
        payload.idtargetpendapatan = editingItem.idtargetpendapatan
      } else if (editingItem.idtarget !== undefined && editingItem.idtarget !== null) {
        payload.idtarget = editingItem.idtarget
      } else if (
        editingItem.targetpendapatanid !== undefined &&
        editingItem.targetpendapatanid !== null
      ) {
        payload.targetpendapatanid = editingItem.targetpendapatanid
      } else if (editingItem.targetid !== undefined && editingItem.targetid !== null) {
        payload.targetid = editingItem.targetid
      } else if (editingItem.id !== undefined && editingItem.id !== null) {
        payload.id = editingItem.id
      }
    }

    setIsSubmitting(true)
    try {
      if (isEditing && editingId) {
        await apiFetchJson<void>(buildTargetItemUrl(targetApiUrl, editingId), {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetchJson<void>(targetApiUrl, {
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
    const isEditing = Boolean(editingId)
    const isSearchingRekening = rekeningLookupQuery.trim().length > 0
    const toggleNode = (key: string) => {
      setExpandedNodeKeys((prev) => ({ ...prev, [key]: !prev[key] }))
    }
    const renderTreeNodes = (nodes: RekeningLookupNode[], depth = 0) => {
      return nodes.map((node) => {
        const hasChildren = node.children.length > 0
        const isExpanded = isSearchingRekening ? true : Boolean(expandedNodeKeys[node.key])
        const isSelected = toNumericString(formState.idrekd) === node.idrekd

        return (
          <div key={`${node.key}-${node.idrekd}`}>
            <button
              type="button"
              onClick={() => {
                setFormState((prev) => ({ ...prev, idrekd: node.idrekd }))
                setRekeningLookupOpen(false)
                setRekeningLookupQuery('')
              }}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-xs ${
                isSelected
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                  : isDarkMode
                    ? 'text-slate-200 hover:bg-slate-700'
                    : 'text-gray-700 hover:bg-gray-100'
              }`}
              style={{ paddingLeft: `${depth * 16 + 8}px` }}
            >
              {hasChildren ? (
                <span
                  onClick={(event) => {
                    event.stopPropagation()
                    toggleNode(node.key)
                  }}
                  className="shrink-0 cursor-pointer"
                >
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </span>
              ) : (
                <span className="w-[14px] shrink-0" />
              )}
              <span className="font-mono">{node.kode}</span>
              <span className="opacity-80">{node.nama}</span>
            </button>
            {hasChildren && isExpanded ? renderTreeNodes(node.children, depth + 1) : null}
          </div>
        )
      })
    }

    return (
      <div className="space-y-6">
        <SectionCard
          title={`Input Data ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Rekening
                </label>
                <div className="relative" ref={rekeningLookupRef}>
                  <button
                    type="button"
                    onClick={toggleRekeningLookup}
                    className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 flex items-center justify-between gap-2 text-left ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300 text-gray-700'
                    }`}
                  >
                    <span className="truncate">
                      {selectedRekeningLabel || 'Pilih rekening (lookup treeview)'}
                    </span>
                    <ChevronDown size={16} className="shrink-0" />
                  </button>
                  {rekeningLookupOpen ? (
                    <div
                      className={`absolute z-20 mt-2 w-full rounded-lg border shadow-lg ${
                        isDarkMode
                          ? 'bg-slate-800 border-slate-600'
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="p-2 border-b border-gray-200 dark:border-slate-700">
                        <div className="relative">
                          <Search
                            size={14}
                            className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
                          />
                          <input
                            type="text"
                            value={rekeningLookupQuery}
                            onChange={(event) => setRekeningLookupQuery(event.target.value)}
                            placeholder="Cari kode atau nama rekening..."
                            className={`w-full pl-8 pr-2 py-1.5 rounded border text-xs outline-none focus:ring-2 focus:ring-blue-500 ${
                              isDarkMode
                                ? 'bg-slate-900 border-slate-600 text-white'
                                : 'bg-white border-gray-300 text-gray-700'
                            }`}
                          />
                        </div>
                      </div>
                      <div className="max-h-72 overflow-auto p-2 space-y-1">
                        {filteredRekeningTree.length === 0 ? (
                          <div
                            className={`px-2 py-2 text-xs ${
                              isDarkMode ? 'text-slate-300' : 'text-gray-500'
                            }`}
                          >
                            Data rekening tidak ditemukan.
                          </div>
                        ) : (
                          renderTreeNodes(filteredRekeningTree)
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Target
                </label>
                <input
                  type="number"
                  min="0"
                  value={formState.target}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, target: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan target"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Tahun
                </label>
                <select
                  value={formState.tahun}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, tahun: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={String(year)}>
                      {year}
                    </option>
                  ))}
                </select>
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
        subtitle={`Manajemen data ${title}`}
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
        {loadError ? (
          <div className="px-6 py-4 text-sm text-red-500 font-semibold">{loadError}</div>
        ) : null}
        {submitError ? (
          <div className="px-6 py-4 text-sm text-red-500 font-semibold">{submitError}</div>
        ) : null}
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
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-4 text-center text-sm ${
                      isDarkMode ? 'text-slate-300' : 'text-gray-500'
                    }`}
                  >
                    Memuat data...
                  </td>
                </tr>
              ) : currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-4 text-center text-sm ${
                      isDarkMode ? 'text-slate-300' : 'text-gray-500'
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                currentItems.map((item, idx) => (
                  <tr
                    key={item.id || `${item.idrekd}-${idx}`}
                    className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                  >
                    <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      {item.kodeRekening}
                    </td>
                    <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      {item.namaRekening}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs text-center ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                    >
                      {item.target}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs text-center ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                    >
                      {item.tahun}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-1">
                        <button
                          onClick={() => handleEdit(item.id)}
                          disabled={!item.id || isSubmitting}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-amber-400 hover:text-amber-400/10'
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
                          onClick={() => void handleDelete(item.id)}
                          disabled={!item.id || isSubmitting}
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
            {Math.min(indexOfLastItem, sortedRows.length)} dari {sortedRows.length} data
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
