import { Edit, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { API_V1_BASE_URL } from '../../../Api/api'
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

type MasterTarifApiItem = {
  idtarif?: number | string
  kdjnstarif?: string | number
  idjnstarif?: string | number
  jnstarif?: string | number
  idmerk?: number | string
  kdmerk?: string | number
  idbbm?: number | string
  kodebbm?: string | number
  thnbuat?: string | number
  tipe?: string | number
  cylinder?: string | number | null
  golbs?: string | number | null
  golum?: string | number | null
  kdumum?: string | number | null
  namatarif?: string
  nilaijual?: string | number
  bobot?: string | number
  nilaitarif?: string | number
  status?: string | number | boolean | null
}

type JenisTarifApiItem = {
  idjnstarif?: string | number
  kdjnstarif?: string | number
  nmjnstarif?: string
  idrekd?: string | number
}

type MerkApiItem = {
  idmerk?: number | string
  kdmerk?: string | number
  nmmerk?: string
}

type BbmApiItem = {
  idbbm?: number | string
  kodebbm?: string | number
  bbm?: string
  namabbm?: string
}

type JnsJrApiItem = {
  jnsjrid?: string | number
  kodejr?: string | number
  goljns?: string
  pu?: string
  roda?: number | string
  keterangan?: string
}

type JnsUmumApiItem = {
  kdumum?: string | number
  nmumum?: string
  keterangan?: string
}

type JnsBobotApiItem = {
  bobotid?: number | string
  bobot?: string | number
}

type FormState = {
  kdjnstarif: string
  idmerk: string
  tipe: string
  namatarif: string
  thnbuat: string
  cylinder: string
  kodebbm: string
  golbs: string
  golum: string
  kdumum: string
  nilaijual: string
  bobot: string
  nilaitarif: string
  status: string
}

type PagedResponse<T> = {
  total?: number
  items?: T[]
}

const PAGED_LIMIT = 200

const title = 'Daftar Tarif'
const apiBaseUrl = API_V1_BASE_URL
const masterTarifApiUrl = `${apiBaseUrl}/mastertarif/`
const jenisTarifApiUrl = `${apiBaseUrl}/jnstarif/`
const merkApiUrl = `${apiBaseUrl}/mastermerk/dropdown`
const bbmApiUrl = `${apiBaseUrl}/masterbbm/`
const jnsJrApiUrl = `${apiBaseUrl}/jnsjr/`
const jnsUmumApiUrl = `${apiBaseUrl}/jnsumum/`
const jnsBobotApiUrl = `${apiBaseUrl}/jnsbobot/`

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'jenis', label: 'Jenis' },
    { key: 'merk', label: 'Merk' },
    { key: 'tahun', label: 'Tahun' },
    { key: 'kode', label: 'Kode' },
    { key: 'tipe', label: 'Tipe' },
    { key: 'nilaijual', label: 'Nilai Jual' },
    { key: 'bobot', label: 'Bobot' },
    { key: 'tarif', label: 'Tarif' },
    { key: 'status', label: 'Status', align: 'center' },
  ],
  data: [],
}

const buildJenisLabel = (item?: JenisTarifApiItem | null) => {
  const kodeValue = item?.kdjnstarif ?? item?.idjnstarif
  const kode = kodeValue === null || kodeValue === undefined ? '' : String(kodeValue)
  const nama = item?.nmjnstarif ?? ''
  if (kode && nama) return `${kode} . ${nama}`
  return kode || nama || ''
}

const normalizeStatus = (value?: MasterTarifApiItem['status']) => {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'Aktif' : 'Non Aktif'
  const normalized = String(value).trim().toLowerCase()
  if (['1', 'y', 'yes', 'aktif', 'active', 'true'].includes(normalized)) {
    return 'Aktif'
  }
  if (['0', 'n', 'no', 'non aktif', 'inactive', 'false'].includes(normalized)) {
    return 'Non Aktif'
  }
  return String(value)
}

const formatNumberId = (value: unknown) => {
  if (value === null || value === undefined || value === '') return ''
  const numeric = Number(String(value).replace(/[^\d.-]/g, ''))
  if (Number.isNaN(numeric)) return String(value)
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numeric)
}

const toIntegerValue = (value: unknown) => {
  if (value === null || value === undefined) return null
  const raw = String(value).trim()
  if (!raw) return null
  const normalized = raw.replace(/\s/g, '').replace(/[.,]/g, '')
  const num = Number(normalized)
  return Number.isNaN(num) ? null : num
}

const toDecimalValue = (value: unknown, maxScale = 4) => {
  if (value === null || value === undefined) return null
  const raw = String(value).trim()
  if (!raw) return null
  const normalized = raw.replace(/\s/g, '')
  const decimalMatch = /([.,])(\d+)$/.exec(normalized)
  if (decimalMatch) {
    if (decimalMatch[2].length > maxScale) return null
    const intPart = normalized.slice(0, decimalMatch.index).replace(/[.,]/g, '')
    const composed = `${intPart}.${decimalMatch[2]}`
    const num = Number(composed)
    return Number.isNaN(num) ? null : num
  }
  const noSeparators = normalized.replace(/[.,]/g, '')
  const num = Number(noSeparators)
  return Number.isNaN(num) ? null : num
}

const normalizeNumberInput = (value: unknown) => {
  const num = toIntegerValue(value)
  return num === null ? '' : String(Math.round(num))
}

const normalizeDecimalInput = (value: unknown, scale: number) => {
  const num = toDecimalValue(value, scale)
  if (num === null) return ''
  return num.toFixed(scale)
}

// Match the backend's midpoint-to-even rounding without binary floating point ties.
const calculateVehicleTariff = (value: string, weight: string) => {
  const normalized = normalizeDecimalInput(weight, 4)
  if (!/^[0-9]+$/.test(value) || !/^[0-9]+[.][0-9]{4}$/.test(normalized)) return ''
  const product = BigInt(value) * BigInt(normalized.replace('.', ''))
  const whole = product / 10000n
  const remainder = product % 10000n
  const roundUp = remainder > 5000n || (remainder === 5000n && whole % 2n === 1n)
  return String(roundUp ? whole + 1n : whole)
}

const formatBobotLabel = (value: string) => value.replace('.', ',')

const buildFormState = (item?: MasterTarifApiItem | null): FormState => ({
  kdjnstarif: item?.kdjnstarif ? String(item.kdjnstarif) : '',
  idmerk: item?.idmerk ? String(item.idmerk) : '',
  tipe: item?.tipe ? String(item.tipe) : '',
  namatarif: item?.namatarif ?? '',
  thnbuat: item?.thnbuat ? String(item.thnbuat) : '',
  cylinder:
    item?.cylinder !== undefined && item?.cylinder !== null
      ? String(item.cylinder)
      : '',
  kodebbm: item?.kodebbm ? String(item.kodebbm) : '',
  golbs: item?.golbs ? String(item.golbs) : '',
  golum: item?.golum ? String(item.golum) : '',
  kdumum: item?.kdumum ? String(item.kdumum) : '',
  nilaijual: item?.nilaijual == null ? '' : String(Math.round(Number(item.nilaijual))),
  bobot: normalizeDecimalInput(item?.bobot, 4),
  nilaitarif: item?.nilaitarif == null ? '' : String(Math.round(Number(item.nilaitarif))),
  status:
    item?.status !== undefined && item?.status !== null && String(item.status) !== ''
      ? String(item.status)
      : '1',
})

const toKey = (value: unknown) =>
  value === null || value === undefined ? '' : String(value)

const resolveMapLabel = (
  map: Map<string, string>,
  ...candidates: Array<string | number | null | undefined>
) => {
  for (const candidate of candidates) {
    const key = toKey(candidate)
    if (key && map.has(key)) {
      return map.get(key) ?? ''
    }
  }
  return ''
}

const extractItems = <T,>(payload: unknown): T[] | null => {
  if (Array.isArray(payload)) {
    return payload as T[]
  }
  if (typeof payload === 'object' && payload !== null) {
    const items = (payload as PagedResponse<T>).items
    if (Array.isArray(items)) {
      return items
    }
  }
  return null
}

const extractTotal = (payload: unknown, fallback: number) => {
  if (typeof payload === 'object' && payload !== null) {
    const total = (payload as PagedResponse<unknown>).total
    if (typeof total === 'number' && Number.isFinite(total)) {
      return total
    }
  }
  return fallback
}

const normalizeTarifConfig = (
  tarifPayload: unknown,
  jenisTarifPayload: unknown,
  merkPayload: unknown,
  bbmPayload: unknown,
): ModuleConfig | null => {
  const tarifItems = extractItems<MasterTarifApiItem>(tarifPayload)
  if (!tarifItems) {
    return null
  }

  const jenisLabelByKey = new Map<string, string>()
  const jenisTarifItems = extractItems<JenisTarifApiItem>(jenisTarifPayload)
  if (jenisTarifItems) {
    for (const item of jenisTarifItems) {
      const label = buildJenisLabel(item)
      if (!label) continue
      if (item.kdjnstarif !== undefined) {
        jenisLabelByKey.set(String(item.kdjnstarif), label)
      }
      if (item.idjnstarif !== undefined) {
        jenisLabelByKey.set(String(item.idjnstarif), label)
      }
    }
  }

  const merkLabelByKey = new Map<string, string>()
  const merkItems = extractItems<MerkApiItem>(merkPayload)
  if (merkItems) {
    for (const item of merkItems) {
      const label = item.nmmerk ?? ''
      if (!label) continue
      if (item.idmerk !== undefined) {
        merkLabelByKey.set(String(item.idmerk), label)
      }
      if (item.kdmerk !== undefined) {
        merkLabelByKey.set(String(item.kdmerk), label)
      }
    }
  } else if (merkPayload && typeof merkPayload === 'object') {
    const entries = Object.entries(merkPayload as Record<string, string>)
    for (const [key, label] of entries) {
      if (label) {
        merkLabelByKey.set(String(key), String(label))
      }
    }
  }

  const bbmLabelByKey = new Map<string, string>()
  const bbmItems = extractItems<BbmApiItem>(bbmPayload)
  if (bbmItems) {
    for (const item of bbmItems) {
      const label = item.namabbm ?? item.bbm ?? ''
      if (!label) continue
      if (item.idbbm !== undefined) {
        bbmLabelByKey.set(String(item.idbbm), label)
      }
      if (item.kodebbm !== undefined) {
        bbmLabelByKey.set(String(item.kodebbm), label)
      }
    }
  }

  const data = tarifItems.map((item, idx) => {
    const jenisLabel = resolveMapLabel(
      jenisLabelByKey,
      item.kdjnstarif,
      item.idjnstarif,
      item.jnstarif,
    )
    const merkLabel = resolveMapLabel(merkLabelByKey, item.idmerk, item.kdmerk)
    const bbmLabel = resolveMapLabel(bbmLabelByKey, item.idbbm, item.kodebbm)

    return {
      id: item.idtarif ?? idx + 1,
      kdjnstarif: item.kdjnstarif ?? item.idjnstarif ?? '',
      idmerk: item.idmerk ?? '',
      jenis: jenisLabel || toKey(item.kdjnstarif),
      merk: merkLabel,
      tahun: item.thnbuat ?? '',
      kode: item.tipe ?? '',
      tipe: item.namatarif ?? '',
      nilaijual: item.nilaijual ?? '',
      bobot: item.bobot ?? '',
      tarif: item.nilaitarif ?? '',
      status: normalizeStatus(item.status),
      bbm: bbmLabel,
    }
  })

  return {
    columns: fallbackConfig.columns,
    data,
  }
}

const buildListUrl = (
  page: number,
  limit: number,
  search: string,
  idrekd: number,
) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    idrekd: String(idrekd),
  })
  const trimmed = search.trim()
  if (trimmed) {
    params.set('search', trimmed)
  }
  return `${masterTarifApiUrl}?${params.toString()}`
}

const buildPagedUrl = (baseUrl: string, page: number, limit: number) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  const separator = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${separator}${params.toString()}`
}

const fetchAllPaged = async <T,>(baseUrl: string) => {
  const first = await apiFetchJson<PagedResponse<T>>(
    buildPagedUrl(baseUrl, 1, PAGED_LIMIT),
  )
  const items = extractItems<T>(first) ?? []
  const total = extractTotal(first, items.length)
  const totalPages = Math.max(1, Math.ceil(total / PAGED_LIMIT))

  if (totalPages <= 1) {
    return items
  }

  const pageRequests: Array<Promise<PagedResponse<T>>> = []
  for (let page = 2; page <= totalPages; page += 1) {
    pageRequests.push(
      apiFetchJson<PagedResponse<T>>(buildPagedUrl(baseUrl, page, PAGED_LIMIT)),
    )
  }

  const pages = await Promise.all(pageRequests)
  const merged = [...items]
  for (const page of pages) {
    const pageItems = extractItems<T>(page)
    if (pageItems) merged.push(...pageItems)
  }
  return merged
}

const fetchFilteredMasterTarifPage = async (
  idrekd: number,
  _search: string,
  kdjnstarif: string,
  page: number,
  limit: number,
  idmerk?: string,
  tipe?: string,
  kdmerk?: string,
) => {
  const normalizedSearch = _search.trim().toLowerCase()
  const needed = page * limit
  const allItems = await fetchAllPaged<MasterTarifApiItem>(
    `${masterTarifApiUrl}?idrekd=${idrekd}`,
  )
  const filtered = allItems.filter((item) => {
    const jenisMatch = kdjnstarif
      ? String(item.kdjnstarif ?? '') === kdjnstarif
      : true
    const merkMatch = idmerk
      ? String(item.idmerk ?? '').trim() === idmerk.trim() ||
        (kdmerk?.trim() ? String(item.kdmerk ?? '').trim() === kdmerk.trim() : false)
      : true
    const tipeMatch = tipe ? String(item.namatarif ?? '') === tipe : true
    const searchMatch = normalizedSearch
      ? [
          item.namatarif,
          item.tipe,
          item.thnbuat,
          item.kdjnstarif,
          item.idmerk,
          item.kdmerk,
          item.nilaijual,
          item.bobot,
          item.nilaitarif,
          item.idtarif,
        ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch))
      : true
    return jenisMatch && merkMatch && tipeMatch && searchMatch
  })
  return {
    items: filtered.slice(0, needed),
    hasMore: filtered.length > needed,
    total: filtered.length,
  }
}

export const SetupDaftarTarifPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [activeTab, setActiveTab] = useState<'pajak' | 'pnbp'>('pajak')
  const [viewMode, setViewMode] = useState<'list' | 'edit'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'jenis',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [selectedJenisTarif, setSelectedJenisTarif] = useState('')
  const [selectedMerk, setSelectedMerk] = useState('')
  const [selectedTipe, setSelectedTipe] = useState('')
  const [tipeOptions, setTipeOptions] = useState<string[]>([])
  const [isTipeLoading, setIsTipeLoading] = useState(false)
  const [isTipeLoaded, setIsTipeLoaded] = useState(false)
  const [filteredTotal, setFilteredTotal] = useState<number | null>(null)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<MasterTarifApiItem[]>([])
  const [jenisTarifItems, setJenisTarifItems] = useState<JenisTarifApiItem[]>([])
  const [merkItems, setMerkItems] = useState<MerkApiItem[]>([])
  const [bbmItems, setBbmItems] = useState<BbmApiItem[]>([])
  const [jnsJrItems, setJnsJrItems] = useState<JnsJrApiItem[]>([])
  const [jnsUmumItems, setJnsUmumItems] = useState<JnsUmumApiItem[]>([])
  const [bobotItems, setBobotItems] = useState<JnsBobotApiItem[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [totalItems, setTotalItems] = useState(0)
  const [hasMoreFiltered, setHasMoreFiltered] = useState(false)
  const tipeLoadRequestRef = useRef(0)

  const filteredJenisTarifItems = useMemo(() => {
    const targetIdrekd = activeTab === 'pajak' ? 4 : 53
    return jenisTarifItems.filter(
      (item) => Number(item.idrekd) === targetIdrekd,
    )
  }, [activeTab, jenisTarifItems])

  const selectedMerkCode = useMemo(() => {
    if (!selectedMerk.trim()) return ''
    const selected = merkItems.find(
      (item) => String(item.idmerk ?? '').trim() === selectedMerk.trim(),
    )
    return String(selected?.kdmerk ?? '').trim()
  }, [merkItems, selectedMerk])

  const bobotOptionValues = useMemo(() => {
    const unique = new Set<string>()
    for (const item of bobotItems) {
      const value = String(item.bobot ?? '').trim()
      if (value) unique.add(value)
    }
    return Array.from(unique)
  }, [bobotItems])

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      setIsLoading(true)
      setLoadError(null)
      try {
        const targetIdrekd = activeTab === 'pajak' ? 4 : 53
        const useFilteredPaging =
          selectedJenisTarif.trim() !== '' ||
          (activeTab === 'pajak' && selectedMerk.trim() !== '') ||
          (activeTab === 'pajak' && selectedTipe.trim() !== '')
        const [tarif, jenisTarif, merk, bbm, jnsJr, jnsUmum, bobot] = await Promise.all([
          useFilteredPaging
            ? fetchFilteredMasterTarifPage(
                targetIdrekd,
                '',
                selectedJenisTarif.trim(),
                currentPage,
                itemsPerPage,
                activeTab === 'pajak' ? selectedMerk.trim() : undefined,
                activeTab === 'pajak' ? selectedTipe.trim() : undefined,
                activeTab === 'pajak' ? selectedMerkCode : undefined,
              )
            : apiFetchJson<PagedResponse<MasterTarifApiItem>>(
                buildListUrl(currentPage, itemsPerPage, '', targetIdrekd),
              ),
          jenisTarifItems.length > 0
            ? Promise.resolve(jenisTarifItems)
            : fetchAllPaged<JenisTarifApiItem>(jenisTarifApiUrl),
          merkItems.length > 0
            ? Promise.resolve(merkItems)
            : fetchAllPaged<MerkApiItem>(merkApiUrl),
          bbmItems.length > 0
            ? Promise.resolve(bbmItems)
            : fetchAllPaged<BbmApiItem>(bbmApiUrl),
          jnsJrItems.length > 0
            ? Promise.resolve(jnsJrItems)
            : fetchAllPaged<JnsJrApiItem>(jnsJrApiUrl),
          jnsUmumItems.length > 0
            ? Promise.resolve(jnsUmumItems)
            : fetchAllPaged<JnsUmumApiItem>(jnsUmumApiUrl),
          bobotItems.length > 0
            ? Promise.resolve(bobotItems)
            : apiFetchJson<unknown>(jnsBobotApiUrl),
        ])

        if (!isMounted) return
        const tarifItems = Array.isArray(tarif)
          ? tarif
          : 'items' in (tarif as object)
            ? ((tarif as { items: MasterTarifApiItem[] }).items ?? [])
            : extractItems<MasterTarifApiItem>(tarif) ?? []
        const jenisTarifList = Array.isArray(jenisTarif) ? jenisTarif : []
        const normalized = normalizeTarifConfig(
          tarifItems,
          jenisTarif,
          merk,
          bbm,
        )
        setModuleConfig(normalized ?? fallbackConfig)
        setApiItems(tarifItems)
        setJenisTarifItems(jenisTarifList)
        setMerkItems(Array.isArray(merk) ? merk : [])
        setBbmItems(Array.isArray(bbm) ? bbm : [])
        setJnsJrItems(Array.isArray(jnsJr) ? jnsJr : [])
        setJnsUmumItems(Array.isArray(jnsUmum) ? jnsUmum : [])
        setBobotItems(extractItems<JnsBobotApiItem>(bobot) ?? [])
        const itemCount = tarifItems.length
        if (useFilteredPaging && typeof tarif === 'object' && tarif !== null && 'hasMore' in tarif) {
          setHasMoreFiltered(Boolean((tarif as { hasMore?: boolean }).hasMore))
          const totalMatched =
            'total' in (tarif as { total?: unknown }) && typeof (tarif as { total?: unknown }).total === 'number'
              ? (tarif as { total: number }).total
              : itemCount
          setFilteredTotal(totalMatched)
          setTotalItems(totalMatched)
        } else {
          setHasMoreFiltered(false)
          setFilteredTotal(null)
          setTotalItems(extractTotal(tarif, itemCount))
        }
      } catch (error) {
        if (!isMounted) return
        setModuleConfig(fallbackConfig)
        setLoadError(error instanceof Error ? error.message : 'Gagal memuat data.')
        setApiItems([])
        setJenisTarifItems([])
        setMerkItems([])
        setBbmItems([])
        setJnsJrItems([])
        setJnsUmumItems([])
        setBobotItems([])
        setFilteredTotal(null)
        setTotalItems(0)
        setHasMoreFiltered(false)
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void load()

    return () => {
      isMounted = false
    }
    }, [
      activeTab,
      currentPage,
      itemsPerPage,
      selectedJenisTarif,
      selectedMerk,
      selectedTipe,
      selectedMerkCode,
      jenisTarifItems,
      merkItems,
      bbmItems,
      jnsJrItems,
      jnsUmumItems,
      bobotItems,
    ])

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const targetIdrekd = activeTab === 'pajak' ? 4 : 53
        const useFilteredPaging =
          selectedJenisTarif.trim() !== '' ||
          (activeTab === 'pajak' && selectedMerk.trim() !== '') ||
          (activeTab === 'pajak' && selectedTipe.trim() !== '')
        const [tarif, jenisTarif, merk, bbm, jnsJr, jnsUmum, bobot] = await Promise.all([
          useFilteredPaging
            ? fetchFilteredMasterTarifPage(
                targetIdrekd,
                '',
                selectedJenisTarif.trim(),
                currentPage,
                itemsPerPage,
                activeTab === 'pajak' ? selectedMerk.trim() : undefined,
                activeTab === 'pajak' ? selectedTipe.trim() : undefined,
                activeTab === 'pajak' ? selectedMerkCode : undefined,
              )
            : apiFetchJson<PagedResponse<MasterTarifApiItem>>(
                buildListUrl(currentPage, itemsPerPage, '', targetIdrekd),
              ),
          jenisTarifItems.length > 0
            ? Promise.resolve(jenisTarifItems)
            : fetchAllPaged<JenisTarifApiItem>(jenisTarifApiUrl),
          merkItems.length > 0
            ? Promise.resolve(merkItems)
            : fetchAllPaged<MerkApiItem>(merkApiUrl),
          bbmItems.length > 0
            ? Promise.resolve(bbmItems)
            : fetchAllPaged<BbmApiItem>(bbmApiUrl),
          jnsJrItems.length > 0
            ? Promise.resolve(jnsJrItems)
            : fetchAllPaged<JnsJrApiItem>(jnsJrApiUrl),
          jnsUmumItems.length > 0
            ? Promise.resolve(jnsUmumItems)
            : fetchAllPaged<JnsUmumApiItem>(jnsUmumApiUrl),
          bobotItems.length > 0
            ? Promise.resolve(bobotItems)
            : apiFetchJson<unknown>(jnsBobotApiUrl),
        ])
        const tarifItems = Array.isArray(tarif)
          ? tarif
          : 'items' in (tarif as object)
            ? ((tarif as { items: MasterTarifApiItem[] }).items ?? [])
            : extractItems<MasterTarifApiItem>(tarif) ?? []
      const jenisTarifList = Array.isArray(jenisTarif) ? jenisTarif : []
      const normalized = normalizeTarifConfig(tarifItems, jenisTarif, merk, bbm)
      setModuleConfig(normalized ?? fallbackConfig)
      setApiItems(tarifItems)
      setJenisTarifItems(jenisTarifList)
      setMerkItems(Array.isArray(merk) ? merk : [])
      setBbmItems(Array.isArray(bbm) ? bbm : [])
      setJnsJrItems(Array.isArray(jnsJr) ? jnsJr : [])
      setJnsUmumItems(Array.isArray(jnsUmum) ? jnsUmum : [])
      setBobotItems(extractItems<JnsBobotApiItem>(bobot) ?? [])
        const itemCount = tarifItems.length
        if (useFilteredPaging && typeof tarif === 'object' && tarif !== null && 'hasMore' in tarif) {
          setHasMoreFiltered(Boolean((tarif as { hasMore?: boolean }).hasMore))
          const totalMatched =
            'total' in (tarif as { total?: unknown }) && typeof (tarif as { total?: unknown }).total === 'number'
              ? (tarif as { total: number }).total
              : itemCount
          setFilteredTotal(totalMatched)
          setTotalItems(totalMatched)
        } else {
          setHasMoreFiltered(false)
          setFilteredTotal(null)
          setTotalItems(extractTotal(tarif, itemCount))
        }
    } catch (error) {
      setModuleConfig(fallbackConfig)
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data.')
      setApiItems([])
      setJenisTarifItems([])
      setMerkItems([])
      setBbmItems([])
      setJnsJrItems([])
      setJnsUmumItems([])
      setBobotItems([])
      setFilteredTotal(null)
      setTotalItems(0)
      setHasMoreFiltered(false)
    } finally {
      setIsLoading(false)
    }
  }

  const loadAllTipeOptions = async (force = false) => {
    if (!force && (isTipeLoading || isTipeLoaded)) return
    const requestId = ++tipeLoadRequestRef.current
    setIsTipeLoading(true)
    try {
      const targetIdrekd = activeTab === 'pajak' ? 4 : 53
      const filterMerk = selectedMerk.trim()
      const allItems = await fetchAllPaged<MasterTarifApiItem>(
        `${masterTarifApiUrl}?idrekd=${targetIdrekd}`,
      )

      const unique = new Set<string>()
      allItems.forEach((item) => {
        const merkMatch = filterMerk
          ? String(item.idmerk ?? '').trim() === filterMerk ||
            (selectedMerkCode !== '' && String(item.kdmerk ?? '').trim() === selectedMerkCode)
          : true
        if (!merkMatch) return
        const tipe = String(item.namatarif ?? '').trim()
        if (tipe) unique.add(tipe)
      })

      if (requestId !== tipeLoadRequestRef.current) return
      setTipeOptions(Array.from(unique).sort((a, b) => a.localeCompare(b)))
      setIsTipeLoaded(true)
    } catch (error) {
      if (requestId !== tipeLoadRequestRef.current) return
      setLoadError(
        error instanceof Error ? error.message : 'Gagal memuat tipe kendaraan.',
      )
    } finally {
      if (requestId !== tipeLoadRequestRef.current) return
      setIsTipeLoading(false)
    }
  }

  const activeConfig = moduleConfig ?? fallbackConfig
  const displayColumns = useMemo(() => {
    if (activeTab === 'pnbp') {
      const allowed = new Set(['jenis', 'tipe', 'tarif', 'status'])
      return activeConfig.columns.filter((col) => allowed.has(col.key))
    }
    return activeConfig.columns
  }, [activeTab, activeConfig.columns])
  const [dataList, setDataList] = useState(activeConfig.data)

  useEffect(() => {
    setDataList(activeConfig.data)
  }, [activeConfig.data])

  useEffect(() => {
    setSelectedTipe('')
    setTipeOptions([])
    setIsTipeLoaded(false)
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== 'pajak') return
    setSelectedTipe('')
    setTipeOptions([])
    setIsTipeLoaded(false)
    void loadAllTipeOptions(true)
  }, [activeTab, selectedMerk, selectedMerkCode])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const handleEdit = (rowId: string) => {
    const numericId = Number(rowId)
    const item = apiItems.find((entry) => Number(entry.idtarif) === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('edit')
  }

  const handleDelete = async (rowId: string) => {
    const numericId = Number(rowId)
    if (Number.isNaN(numericId)) return
    if (!window.confirm('Hapus data tarif ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await apiFetchJson<void>(joinUrl(masterTarifApiUrl, String(numericId)), {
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
      const normalizedBobot = normalizeDecimalInput(formState.bobot, 4)
      if (
        activeTab === 'pajak' &&
        normalizedBobot !== '' &&
        !bobotOptionValues.includes(normalizedBobot)
      ) {
        setSubmitError('Nilai bobot harus dipilih dari daftar yang tersedia.')
        return
      }
      if (activeTab === 'pajak') {
        const year = Number(formState.thnbuat)
        if (!Number.isInteger(year) || year < 1 || year > new Date().getFullYear()) {
          throw new Error('Tahun kendaraan tidak valid atau melebihi tahun ini.')
        }
        if (![formState.kdjnstarif, formState.namatarif, formState.kodebbm, formState.golbs,
          formState.golum, formState.cylinder, normalizedBobot].every((field) => field.trim())) {
          throw new Error('Lengkapi data tarif kendaraan dan pilih bobot.')
        }
        const expected = calculateVehicleTariff(formState.nilaijual, normalizedBobot)
        if (Number(expected) <= 0 || expected !== formState.nilaitarif) {
          throw new Error('Periksa NJKB dan bobot, lalu klik Hitung sebelum menyimpan.')
        }
      }
      const basePayload = {
        kdjnstarif: formState.kdjnstarif,
        namatarif: formState.namatarif,
        nilaitarif: normalizeNumberInput(formState.nilaitarif),
        status: formState.status,
      }
      const payload =
        activeTab === 'pnbp'
          ? basePayload
          : {
              ...basePayload,
              idmerk: Number(formState.idmerk) || undefined,
              tipe: formState.tipe,
              thnbuat: Number(formState.thnbuat) || undefined,
              cylinder: Number(formState.cylinder) || undefined,
              kodebbm: formState.kodebbm,
              golbs: formState.golbs,
              golum: formState.golum,
              kdumum: formState.kdumum,
              nilaijual: normalizeNumberInput(formState.nilaijual),
              bobot: normalizedBobot === '' ? undefined : normalizedBobot,
            }
      if (editingId === null) {
        await apiFetchJson<void>(masterTarifApiUrl, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetchJson<void>(joinUrl(masterTarifApiUrl, String(editingId)), {
          method: 'PUT',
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

  const handleHitung = () => {
    const nilaitarif = calculateVehicleTariff(formState.nilaijual, formState.bobot)
    setSubmitError(Number(nilaitarif) > 0 ? null : 'Isi NJKB dan pilih bobot yang valid.')
    setFormState((prev) => ({ ...prev, nilaitarif }))
  }

  const filteredData = useMemo(() => {
    const filteredByJenis =
      selectedJenisTarif.trim() === ''
        ? dataList
        : dataList.filter(
            (item) => String(item.kdjnstarif ?? '') === selectedJenisTarif,
          )
    const filteredByMerk =
      activeTab === 'pajak' && selectedMerk.trim() !== ''
        ? filteredByJenis.filter(
            (item) => String(item.idmerk ?? '') === selectedMerk,
          )
        : filteredByJenis
    const filteredByTipe =
      activeTab === 'pajak' && selectedTipe.trim() !== ''
        ? filteredByMerk.filter(
            (item) => String(item.tipe ?? '') === selectedTipe,
          )
        : filteredByMerk
    const sortedItems = [...filteredByTipe]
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
  }, [dataList, sortConfig, selectedJenisTarif, selectedMerk, selectedTipe, activeTab])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const useFilteredPaging =
    selectedJenisTarif.trim() !== '' ||
    (activeTab === 'pajak' && selectedMerk.trim() !== '') ||
    (activeTab === 'pajak' && selectedTipe.trim() !== '')
  const currentItems = useFilteredPaging
    ? filteredData.slice(indexOfFirstItem, indexOfLastItem)
    : filteredData
  const totalRowsForPagination = useFilteredPaging
    ? filteredTotal ?? filteredData.length
    : totalItems
  const basePages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage))
  const totalPages = useFilteredPaging
    ? filteredTotal !== null
      ? Math.max(1, Math.ceil(filteredTotal / itemsPerPage))
      : hasMoreFiltered
        ? Math.max(basePages + 1, currentPage + 1)
        : basePages
    : Math.max(1, Math.ceil(totalRowsForPagination / itemsPerPage))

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

  if (viewMode === 'edit') {
    const isPnbp = activeTab === 'pnbp'
    return (
      <div className="space-y-6">
        <SectionCard
          title="Edit Data Tarif"
          subtitle="Perbarui data tarif terpilih"
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-2">
              {isPnbp ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                    <label className="text-xs font-bold uppercase text-gray-500">
                      Jenis Tarif
                    </label>
                    <select
                      value={formState.kdjnstarif}
                      onChange={(event) =>
                        setFormState((prev) => ({
                          ...prev,
                          kdjnstarif: event.target.value,
                        }))
                      }
                      className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDarkMode
                          ? 'bg-slate-700 border-slate-600 text-white'
                          : 'bg-white border-gray-300'
                      }`}
                    >
                      <option value="">Pilih jenis tarif</option>
                      {filteredJenisTarifItems.map((item) => (
                        <option
                          key={String(item.kdjnstarif)}
                          value={String(item.kdjnstarif)}
                        >
                          {buildJenisLabel(item)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                    <label className="text-xs font-bold uppercase text-gray-500">
                      Tipe
                    </label>
                    <input
                      type="text"
                      value={formState.namatarif}
                      onChange={(event) =>
                        setFormState((prev) => ({
                          ...prev,
                          namatarif: event.target.value,
                        }))
                      }
                      className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDarkMode
                          ? 'bg-slate-700 border-slate-600 text-white'
                          : 'bg-white border-gray-300'
                      }`}
                      placeholder="Masukkan nama tarif"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                    <label className="text-xs font-bold uppercase text-gray-500">
                      Nilai Tarif
                    </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500">Rp</span>
                        <input
                          type="text"
                          value={formatNumberId(formState.nilaitarif)}
                          onChange={(event) =>
                            setFormState((prev) => ({
                              ...prev,
                              nilaitarif: normalizeNumberInput(event.target.value),
                            }))
                          }
                          className={`w-52 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDarkMode
                              ? 'bg-slate-700 border-slate-600 text-white'
                              : 'bg-white border-gray-300'
                          }`}
                        />
                      </div>
                    </div>

                  <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                    <label className="text-xs font-bold uppercase text-gray-500">
                      Status
                    </label>
                    <select
                      value={formState.status}
                      onChange={(event) =>
                        setFormState((prev) => ({
                          ...prev,
                          status: event.target.value,
                        }))
                      }
                      className={`w-40 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDarkMode
                          ? 'bg-slate-700 border-slate-600 text-white'
                          : 'bg-white border-gray-300'
                      }`}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Non Aktif</option>
                    </select>
                  </div>
                </>
              ) : null}

              {!isPnbp ? (
              <>
              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Jenis Tarif
                </label>
                <select
                  value={formState.kdjnstarif}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kdjnstarif: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih jenis tarif</option>
                  {filteredJenisTarifItems.map((item) => (
                    <option key={String(item.kdjnstarif)} value={String(item.kdjnstarif)}>
                      {buildJenisLabel(item)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">Tipe</label>
                <input
                  type="text"
                  value={formState.namatarif}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, namatarif: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama tarif"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Merk Kendaraan
                </label>
                <select
                  value={formState.idmerk}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idmerk: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih merk</option>
                  {merkItems.map((item) => (
                    <option key={String(item.idmerk)} value={String(item.idmerk)}>
                      {item.kdmerk ? `${item.kdmerk} . ${item.nmmerk ?? ''}` : item.nmmerk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Tahun Pembuatan
                </label>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    type="number"
                    value={formState.thnbuat}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, thnbuat: event.target.value }))
                    }
                    className={`w-28 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  />
                  <span className="text-xs font-semibold text-gray-500">Isi Silinder</span>
                  <input
                    type="number"
                    value={formState.cylinder}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, cylinder: event.target.value }))
                    }
                    className={`w-24 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  />
                  <span className="text-xs font-semibold text-gray-500">CC</span>
                  <span className="text-xs font-semibold text-gray-500">Bahan Bakar</span>
                  <select
                    value={formState.kodebbm}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, kodebbm: event.target.value }))
                    }
                    className={`min-w-[140px] p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  >
                    <option value="">Pilih</option>
                    {bbmItems.map((item) => (
                      <option key={String(item.kodebbm)} value={String(item.kodebbm)}>
                        {item.namabbm ?? item.bbm ?? item.kodebbm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Gol Kendaraan Pribadi
                </label>
                <select
                  value={formState.golbs}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, golbs: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih golongan pribadi</option>
                  {jnsJrItems.map((item) => {
                    const id = item.jnsjrid ?? ''
                    const kode = item.kodejr ? String(item.kodejr) : ''
                    const ket = item.keterangan ? String(item.keterangan) : ''
                    const label =
                      kode && ket ? `${kode} . ${ket}` : ket || kode || String(id)
                    return (
                      <option key={String(id)} value={String(id)}>
                        {label}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Gol Kendaraan Umum
                </label>
                <select
                  value={formState.golum}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, golum: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih golongan umum</option>
                  {jnsJrItems.map((item) => {
                    const id = item.jnsjrid ?? ''
                    const kode = item.kodejr ? String(item.kodejr) : ''
                    const ket = item.keterangan ? String(item.keterangan) : ''
                    const label =
                      kode && ket ? `${kode} . ${ket}` : ket || kode || String(id)
                    return (
                      <option key={String(id)} value={String(id)}>
                        {label}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Kategori Kendaraan Umum
                </label>
                <select
                  value={formState.kdumum}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kdumum: event.target.value }))
                  }
                  className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih kategori umum</option>
                  {jnsUmumItems.map((item) => {
                    const id = item.kdumum ?? ''
                    const kode = item.kdumum ? String(item.kdumum) : ''
                    const ket = item.keterangan ? String(item.keterangan) : ''
                    const nama = item.nmumum ? String(item.nmumum) : ''
                    const label =
                      kode && ket
                        ? `${kode} . ${ket}`
                        : ket || nama || kode || String(id)
                    return (
                      <option key={String(id)} value={String(id)}>
                        {label}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">N J K B</label>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-gray-500">Rp</span>
                  <input
                    type="text"
                    value={formatNumberId(formState.nilaijual)}
                    onChange={(event) =>
                      setFormState((prev) => ({
                        ...prev,
                        nilaijual: normalizeNumberInput(event.target.value),
                      }))
                    }
                    className={`w-52 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  />
                  <select
                    value={formState.bobot}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, bobot: event.target.value }))
                    }
                    className={`w-24 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  >
                    <option value="">Bobot</option>
                    {bobotOptionValues.map((value) => (
                      <option key={value} value={value}>
                        {formatBobotLabel(value)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleHitung}
                    className="text-xs font-bold text-blue-600 hover:underline"
                  >
                    Hitung
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">
                  Nilai Tarif
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-gray-500">Rp</span>
                  <input
                    type="text"
                    value={formatNumberId(formState.nilaitarif)}
                    readOnly
                    disabled
                    className={`w-52 p-2 rounded border outline-none ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-gray-100 border-gray-300 text-gray-600'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 items-center">
                <label className="text-xs font-bold uppercase text-gray-500">Status</label>
                <select
                  value={formState.status}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, status: event.target.value }))
                  }
                  className={`w-40 p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="1">Aktif</option>
                  <option value="0">Non Aktif</option>
                </select>
              </div>
              </>
              ) : null}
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
                className="px-6 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-70"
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
        aria-label="Daftar tarif"
      >
        {[
          { id: 'pajak' as const, label: 'Pajak Daerah' },
          { id: 'pnbp' as const, label: 'PNBP-SWDKLLJ' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id)
              setCurrentPage(1)
              setSelectedJenisTarif('')
              setSelectedMerk('')
              setSelectedTipe('')
            }}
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

      <>
        <div
          className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
            isDarkMode
              ? 'bg-slate-800 border-slate-700'
              : 'bg-white border-gray-200'
          }`}
        >
          <div className="flex gap-2 w-full sm:w-auto">
            <select
            aria-label="Jenis tarif"
              value={selectedJenisTarif}
              onChange={(event) => {
                setSelectedJenisTarif(event.target.value)
                setCurrentPage(1)
              }}
              className={`search-param-select px-3 py-2 w-full sm:w-56 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-gray-50 border-gray-300 text-gray-700'
              }`}
            >
              <option value="">Semua Jenis Tarif</option>
              {filteredJenisTarifItems.map((item) => (
                <option key={String(item.kdjnstarif)} value={String(item.kdjnstarif)}>
                  {buildJenisLabel(item)}
                </option>
              ))}
            </select>
            {activeTab === 'pajak' ? (
              <select
            aria-label="Merek"
                value={selectedMerk}
                onChange={(event) => {
                  setSelectedMerk(event.target.value)
                  setCurrentPage(1)
                }}
                className={`search-param-select px-3 py-2 w-full sm:w-56 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? 'bg-slate-900 border-slate-600 text-white'
                    : 'bg-gray-50 border-gray-300 text-gray-700'
                }`}
              >
                <option value="">Semua Merk</option>
                {merkItems.map((item) => (
                  <option key={String(item.idmerk)} value={String(item.idmerk)}>
                    {item.kdmerk ? `${item.kdmerk} . ${item.nmmerk ?? ''}` : item.nmmerk}
                  </option>
                ))}
              </select>
            ) : null}
            {activeTab === 'pajak' ? (
              <select
            aria-label="Tipe"
                value={selectedTipe}
                onChange={(event) => {
                  setSelectedTipe(event.target.value)
                  setCurrentPage(1)
                }}
                className={`search-param-select px-3 py-2 w-full sm:w-56 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? 'bg-slate-900 border-slate-600 text-white'
                    : 'bg-gray-50 border-gray-300 text-gray-700'
                }`}
              >
                <option value="">{isTipeLoading ? 'Memuat tipe...' : 'Semua Tipe'}</option>
                {tipeOptions.map((tipe) => (
                  <option key={tipe} value={tipe}>
                    {tipe}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <button
            onClick={() => {
              setEditingId(null)
              setFormState({ ...buildFormState(), status: '1' })
              setSubmitError(null)
              setViewMode('edit')
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors"
          >
            Tambah Data
          </button>
        </div>

        <SectionCard
          title={`Daftar ${title}`}
          subtitle={
            activeTab === 'pajak'
              ? 'Manajemen data tarif pajak daerah'
              : 'Manajemen data tarif PNBP-SWDKLLJ'
          }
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
          {loadError ? (
            <div className="px-6 py-4 text-sm text-red-500 font-semibold">
              {loadError}
            </div>
          ) : null}
          {isLoading ? (
            <div
              className={`px-6 py-8 text-sm ${
                isDarkMode ? 'text-slate-300' : 'text-gray-500'
              }`}
            >
              Memuat data {activeTab === 'pajak' ? 'pajak daerah' : 'PNBP-SWDKLLJ'}...
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead
                    className={`text-xs uppercase font-bold ${
                      isDarkMode
                        ? 'bg-slate-700 text-gray-300'
                        : 'bg-gray-50 text-gray-500'
                    } border-b ${
                      isDarkMode ? 'border-slate-600' : 'border-gray-200'
                    }`}
                  >
                    <tr>
                        {displayColumns.map((col) => (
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
                  <tbody
                    className={`divide-y ${
                      isDarkMode ? 'divide-slate-700' : 'divide-gray-100'
                    }`}
                  >
                    {currentItems.map((item, idx) => (
                      <tr
                        key={String(item.id ?? `${item.kode}-${idx}`)}
                        className={`hover:${
                          isDarkMode ? 'bg-slate-700' : 'bg-gray-50'
                        } transition-colors`}
                      >
                        {displayColumns.map((col) => (
                          <td
                            key={col.key}
                            className={`px-6 py-4 ${
                              col.align === 'center' ? 'text-center' : ''
                            } text-xs ${
                              isDarkMode ? 'text-gray-300' : 'text-gray-600'
                            }`}
                          >
                            {col.key === 'id' ? (
                              indexOfFirstItem + idx + 1
                            ) : col.key === 'status' ? (
                              <span
                                className={`px-2 py-1 rounded-full font-bold ${
                                  item.status === 'Aktif'
                                    ? 'bg-green-100 text-green-700'
                                    : item.status
                                      ? 'bg-orange-100 text-orange-700'
                                      : 'bg-gray-100 text-gray-500'
                                }`}
                              >
                                {String(item.status ?? '')}
                              </span>
                            ) : col.key === 'nilaijual' || col.key === 'tarif' ? (
                              <span className="font-mono text-gray-800 dark:text-white">
                                {formatNumberId(item[col.key])}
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
                                {String(item[col.key] ?? '')}
                              </span>
                            )}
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
                  {Math.min(indexOfLastItem, totalRowsForPagination)} dari{' '}
                  {totalRowsForPagination}
                  data
                </span>
                <div className="flex gap-1 items-center">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className={`px-3 py-1 text-xs font-bold rounded border ${
                      isDarkMode
                        ? 'border-slate-600 text-gray-400'
                        : 'border-gray-300 text-gray-600'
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
                    onClick={() =>
                      setCurrentPage(Math.min(totalPages, currentPage + 1))
                    }
                    disabled={currentPage === totalPages}
                    className={`px-3 py-1 text-xs font-bold rounded border ${
                      isDarkMode
                        ? 'border-slate-600 text-gray-400'
                        : 'border-gray-300 text-gray-600'
                    } disabled:opacity-50`}
                  >
              Berikutnya
                  </button>
                </div>
              </div>
            </>
          )}
        </SectionCard>
      </>
    </div>
  )
}
