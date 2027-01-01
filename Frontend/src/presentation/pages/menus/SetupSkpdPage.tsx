import { ChevronDown, ChevronRight, Edit, Filter, Plus, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson } from '../../../Api/http'
import { apiV1Url } from '../../../Api/api'
import { masterBankApi, type MasterBank } from '../../../Api/masterbank'
import { masterKauptApi, type MasterKaupt } from '../../../Api/masterkaupt'
import { masterBendaharaApi, type MasterBendaharaRead } from '../../../Api/masterbendahara'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterPegawaiApi } from '../../../Api/masterpegawai'
import { getStoredAuth } from '../../../Api/auth'
import { masterUptApi } from '../../../Api/masterupt'
import type { MasterUptRead, MasterUptCreate } from '../../../Api/masterupt'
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

type SkpdApiItem = MasterUptRead

type BankApiItem = MasterBank

type KauptApiItem = MasterKaupt

type PegawaiApiItem = {
  idpegawai?: number | null
  idpeg?: number
  pegawai_id?: number
  id_pegawai?: number
  nip?: string | null
  nama?: string | null
  jabatan?: string | null
}

type StruRekApiItem = {
  mtglevel?: string
}

type BendaharaApiItem = MasterBendaharaRead

type InfoPemdaItem = {
  propid?: number | string
  paramvalue?: string | null
  paramnumvalue?: number | string | null
}

type KabKotaApiItem = MasterKabKota

const title = 'Data SKPD UPT'
const levelApiUrl = `${apiV1Url('jnsstrurek')}/`
const infoPemdaApiUrl = apiV1Url('infopemda/propid')

type FormState = {
  idupt: string
  idparent: string
  kdupt: string
  nmupt: string
  kdlevel: string
  upt_type: string
  akroupt: string
  alamat: string
  telepon: string
  idbank: string
  idkabkota: string
  kepala: string
  koordinator: string
  bendahara: string
  norekb: string
  status: string
}

const fallbackConfig: ModuleConfig = {
  columns: [
    { key: 'id', label: 'No', align: 'center' },
    { key: 'kode', label: 'Kode UPT' },
    { key: 'nama', label: 'Nama UPT' },
    { key: 'level', label: 'Level', align: 'center' },
    { key: 'tipe', label: 'Tipe', align: 'center' },
    { key: 'akronim', label: 'Akronim' },
    { key: 'status', label: 'Status', align: 'center' },
  ],
  data: [
    {
      id: 1,
      kode: '1.20.',
      nama: 'BAPENDA',
      level: '1',
      tipe: 'H',
      akronim: '-',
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

  const data = (payload as SkpdApiItem[]).map((item) => ({
    id: item.idupt ?? '',
    kode: item.kdupt ?? '',
    nama: item.nmupt ?? '',
    level: item.kdlevel ?? '',
    tipe: item.upt_type ?? '',
    akronim: item.akroupt ?? '',
    status: formatStatus(item.status),
  }))

  return {
    columns: [
      { key: 'id', label: 'No', align: 'center' },
      { key: 'kode', label: 'Kode UPT' },
      { key: 'nama', label: 'Nama UPT' },
      { key: 'level', label: 'Level', align: 'center' },
      { key: 'tipe', label: 'Tipe', align: 'center' },
      { key: 'akronim', label: 'Akronim' },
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

const buildFormState = (item?: SkpdApiItem | null): FormState => ({
  idupt: item?.idupt !== undefined ? String(item.idupt) : '',
  idparent: item?.idparent !== undefined && item?.idparent !== null ? String(item.idparent) : '',
  kdupt: item?.kdupt?.trim() ?? '',
  nmupt: item?.nmupt ?? '',
  kdlevel: item?.kdlevel?.trim() ?? '',
  upt_type: item?.upt_type?.trim() ?? '',
  akroupt: item?.akroupt ?? '',
  alamat: item?.alamat ?? '',
  telepon: item?.telepon ?? '',
  idbank: item?.idbank !== undefined && item?.idbank !== null ? String(item.idbank) : '',
  idkabkota:
    item?.idkabkota !== undefined && item?.idkabkota !== null ? String(item.idkabkota) : '',
  kepala: item?.kepala != null ? String(item.kepala) : '',
  koordinator: item?.koordinator != null ? String(item.koordinator) : '',
  bendahara: item?.bendahara != null ? String(item.bendahara) : '',
  norekb: item?.norekb ?? '',
  status:
    item?.status !== undefined && item?.status !== null ? String(item.status) : '1',
})

const requireAuth = () => {
  const auth = getStoredAuth()
  if (!auth) throw new Error('Sesi login tidak tersedia. Silakan masuk kembali.')
  return auth
}

const loadAllUpts = async (): Promise<MasterUptRead[]> => {
  const auth = requireAuth()
  const items: MasterUptRead[] = []
  for (let page = 1; ; page += 1) {
    const batch = await masterUptApi.list(auth, { page, limit: 200 })
    items.push(...batch)
    if (batch.length < 200) return items
  }
}

const loadAllBendahara = async (): Promise<MasterBendaharaRead[]> => {
  const auth = requireAuth()
  const items: MasterBendaharaRead[] = []
  for (let page = 1; ; page += 1) {
    const batch = await masterBendaharaApi.list(auth, { page, limit: 200 })
    items.push(...batch)
    if (batch.length < 200) return items
  }
}

const buildPayload = (state: FormState): MasterUptCreate => {
  const optionalId = (value: string) => value.trim() ? Number(value) : null
  return {
    kdupt: state.kdupt.trim(), nmupt: state.nmupt.trim(),
    upt_type: state.upt_type.trim(), kdlevel: state.kdlevel.trim(),
    akroupt: state.akroupt.trim(), alamat: state.alamat.trim(),
    telepon: state.telepon.trim(), norekb: state.norekb.trim(), status: state.status,
    idparent: optionalId(state.idparent), idbank: optionalId(state.idbank),
    idkabkota: optionalId(state.idkabkota), kepala: optionalId(state.kepala),
    koordinator: optionalId(state.koordinator), bendahara: optionalId(state.bendahara),
  }
}

const resolvePegawaiId = (item: {
  idpegawai?: number | null
  idpeg?: number
  pegawai_id?: number
  id_pegawai?: number
}) => {
  return item.idpegawai ?? item.idpeg ?? item.pegawai_id ?? item.id_pegawai ?? null
}

const buildPegawaiLabel = (item: {
  nip?: string | null
  nama?: string | null
  jabatan?: string | null
}) => {
  const parts = [item.nip, item.nama, item.jabatan].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : ''
}

const buildBankLabel = (bank: BankApiItem) => {
  const parts = [bank.kodebank, bank.namabank, bank.akronimbank, bank.cabangbank].filter(
    Boolean,
  )
  return parts.length > 0 ? parts.join(' - ') : ''
}

const buildUptLabel = (item: SkpdApiItem) => {
  const parts = [item.kdupt, item.nmupt].filter(Boolean)
  return parts.length > 0 ? parts.join(' - ') : ''
}

type TreeNode = {
  id: string
  item: SkpdApiItem
  children: TreeNode[]
}

const getFieldValue = (item: SkpdApiItem, key: string) => {
  switch (key) {
    case 'id':
      return item.idupt ?? ''
    case 'kode':
      return item.kdupt ?? ''
    case 'nama':
      return item.nmupt ?? ''
    case 'level':
      return item.kdlevel ?? ''
    case 'tipe':
      return item.upt_type ?? ''
    case 'akronim':
      return item.akroupt ?? ''
    case 'status':
      return formatStatus(item.status)
    default:
      return ''
  }
}

const buildTree = (items: SkpdApiItem[]) => {
  const nodeMap = new Map<string, TreeNode>()
  const roots: TreeNode[] = []

  items.forEach((item, index) => {
    const id = item.idupt !== undefined && item.idupt !== null ? String(item.idupt) : `row-${index}`
    nodeMap.set(id, { id, item, children: [] })
  })

  nodeMap.forEach((node) => {
    const parentId =
      node.item.idparent !== undefined && node.item.idparent !== null
        ? String(node.item.idparent)
        : ''
    const parent = parentId ? nodeMap.get(parentId) : undefined
    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  })

  return roots
}

const sortTree = (
  nodes: TreeNode[],
  sortKey: string,
  direction: SortConfig['direction'],
): TreeNode[] => {
  const sorted = [...nodes]
  sorted.sort((a, b) => {
    const left = getFieldValue(a.item, sortKey)
    const right = getFieldValue(b.item, sortKey)
    if (left === right) return 0
    if (left === undefined || left === null || left === '') return 1
    if (right === undefined || right === null || right === '') return -1
    return left < right ? (direction === 'asc' ? -1 : 1) : direction === 'asc' ? 1 : -1
  })

  return sorted.map((node) => ({
    ...node,
    children: sortTree(node.children, sortKey, direction),
  }))
}

const filterTree = (
  nodes: TreeNode[],
  query: string,
  field: string,
  matchExact: boolean,
) => {
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) {
    return nodes
  }

  const matchesItem = (item: SkpdApiItem) => {
    if (field !== 'all') {
      const value = String(getFieldValue(item, field)).toLowerCase()
      return matchExact ? value === normalizedQuery : value.includes(normalizedQuery)
    }

    const values = [
      getFieldValue(item, 'kode'),
      getFieldValue(item, 'nama'),
      getFieldValue(item, 'level'),
      getFieldValue(item, 'tipe'),
      getFieldValue(item, 'akronim'),
      getFieldValue(item, 'status'),
    ]
      .map((value) => String(value).toLowerCase())
      .filter(Boolean)

    return values.some((value) =>
      matchExact ? value === normalizedQuery : value.includes(normalizedQuery),
    )
  }

  const filterNodes = (items: TreeNode[]): TreeNode[] => {
    return items
      .map((node) => {
        const filteredChildren = filterNodes(node.children)
        if (matchesItem(node.item) || filteredChildren.length > 0) {
          return { ...node, children: filteredChildren }
        }
        return null
      })
      .filter((node): node is TreeNode => node !== null)
  }

  return filterNodes(nodes)
}

export const SetupSkpdPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'kode',
    direction: 'asc',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [apiItems, setApiItems] = useState<SkpdApiItem[]>([])
  const [bankList, setBankList] = useState<BankApiItem[]>([])
  const parentList = useMemo(() => apiItems.filter(item => item.upt_type?.trim() === 'H').sort((a, b) => (a.kdupt ?? '').localeCompare(b.kdupt ?? '')), [apiItems])
  const coordinatorList = useMemo(() => apiItems.filter(item => item.upt_type?.trim() === 'D'), [apiItems])
  const [kauptList, setKauptList] = useState<KauptApiItem[]>([])
  const [pegawaiList, setPegawaiList] = useState<PegawaiApiItem[]>([])
  const [, setLevelList] = useState<StruRekApiItem[]>([])
  const [bendaharaList, setBendaharaList] = useState<BendaharaApiItem[]>([])
  const [kabKotaList, setKabKotaList] = useState<KabKotaApiItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({})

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
        const data = await loadAllUpts()
        if (!isMounted) return
        const normalized = normalizeApiConfig(data)
        setModuleConfig(
          normalized ?? (isModuleConfig(data) ? data : fallbackConfig),
        )
        setApiItems(Array.isArray(data) ? data : [])
      } catch (error) {
        if (!isMounted) return
        setSubmitError(error instanceof Error ? error.message : 'Gagal memuat data SKPD.')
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

    const loadBendaharaOptions = async () => {
      try {
        const bendaharaData = await loadAllBendahara()
        if (!isMounted) return
        setBendaharaList(Array.isArray(bendaharaData) ? bendaharaData : [])
      } catch {
        if (!isMounted) return
        setBendaharaList([])
      }
    }

    void loadBendaharaOptions()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const load = async () => {
      try {
        const auth = requireAuth()
        const items: PegawaiApiItem[] = []
        for (let page = 1; ; page += 1) {
          const batch = await masterPegawaiApi.dropdown(auth, { page, limit: 200 }, { signal: controller.signal })
          if (!active) return
          items.push(...batch)
          if (batch.length < 200) break
        }
        setPegawaiList(items)
      } catch (error) {
        if (active) setSubmitError(error instanceof Error ? error.message : 'Gagal memuat pegawai.')
      }
    }
    void load()
    return () => { active = false; controller.abort() }
  }, [])

  const bendaharaOptions = useMemo(() => {
    const pegawaiMap = new Map<string, PegawaiApiItem>()
    pegawaiList.forEach((pegawai) => {
      const id = resolvePegawaiId(pegawai)
      if (id !== null && id !== undefined) {
        pegawaiMap.set(String(id), pegawai)
      }
    })

    return bendaharaList
      .map((bendahara) => {
        const pegawaiId = resolvePegawaiId(bendahara)
        const label =
          buildPegawaiLabel({
            nip: pegawaiMap.get(String(pegawaiId ?? ''))?.nip,
            nama: pegawaiMap.get(String(pegawaiId ?? ''))?.nama,
            jabatan: pegawaiMap.get(String(pegawaiId ?? ''))?.jabatan ?? bendahara.jabatan,
          }) || `Bendahara #${bendahara.idbend}`
        if (!bendahara.idbend) {
          return null
        }
        return { idbend: String(bendahara.idbend), label }
      })
      .filter(
        (item): item is { idbend: string; label: string } => item !== null,
      )
  }, [bendaharaList, pegawaiList])

  useEffect(() => {
    let isMounted = true

    const loadLevels = async () => {
      try {
        const data = await apiFetchJson<StruRekApiItem[]>(levelApiUrl)
        if (!isMounted) return
        setLevelList(Array.isArray(data) ? data : [])
      } catch {
        if (!isMounted) return
        setLevelList([])
      }
    }

    void loadLevels()

    return () => {
      isMounted = false
    }
  }, [])



  useEffect(() => {
    let isMounted = true

    const loadKepalaOptions = async () => {
      try {
        const kauptData = await masterKauptApi.list()
        if (!isMounted) return
        setKauptList(Array.isArray(kauptData) ? kauptData : [])
      } catch {
        if (!isMounted) return
        setKauptList([])
      }
    }

    void loadKepalaOptions()

    return () => {
      isMounted = false
    }
  }, [])

  const kepalaOptions = useMemo(() => {
    const pegawaiMap = new Map<string, PegawaiApiItem>()
    pegawaiList.forEach((pegawai) => {
      const id = resolvePegawaiId(pegawai)
      if (id !== null && id !== undefined) {
        pegawaiMap.set(String(id), pegawai)
      }
    })

    return kauptList
      .map((kaupt) => {
        const id = kaupt.idkaupt
        if (id === null || id === undefined) {
          return null
        }
        const pegawaiId = resolvePegawaiId(kaupt)
        const pegawai = pegawaiId !== null ? pegawaiMap.get(String(pegawaiId)) : undefined
        const label =
          buildPegawaiLabel({
            nip: pegawai?.nip,
            nama: pegawai?.nama,
            jabatan: pegawai?.jabatan,
          }) || String(kaupt.idkaupt ?? '')
        return { id: String(kaupt.idkaupt), label }
      })
      .filter((item): item is { id: string; label: string } => item !== null)
  }, [kauptList, pegawaiList])
  useEffect(() => {
    let isMounted = true

    const loadBanks = async () => {
      try {
        const data = await masterBankApi.list()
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

    const loadKabKota = async () => {
      try {
        const [pemdaData, kabData, provinsiData] = await Promise.all([
          apiFetchJson<InfoPemdaItem | InfoPemdaItem[]>(infoPemdaApiUrl),
          masterKabKotaApi.list(),
          apiFetchJson<Array<{ idprovinsi: number; kdprovinsi: string }>>(`${apiV1Url('masterprovinsi')}/`),
        ])
        if (!isMounted) return

        const propidValue = Array.isArray(pemdaData)
          ? (pemdaData[0]?.propid ?? pemdaData[0]?.paramvalue ?? pemdaData[0]?.paramnumvalue)
          : (pemdaData?.propid ?? pemdaData?.paramvalue ?? pemdaData?.paramnumvalue)
        const propid = propidValue !== undefined && propidValue !== null ? String(propidValue) : ''
        const province = provinsiData.find(item => item.kdprovinsi.trim() === propid.trim())
        const provinceId = province ? String(province.idprovinsi) : propid
        const list = Array.isArray(kabData) ? kabData : []
        const filtered = provinceId
          ? list.filter((item) =>
              item.idprovinsi !== undefined && item.idprovinsi !== null
                ? String(item.idprovinsi) === provinceId
                : true,
            )
          : list

        setKabKotaList(filtered)
      } catch {
        if (!isMounted) return
        setKabKotaList([])
      }
    }

    void loadKabKota()

    return () => {
      isMounted = false
    }
  }, [])

  const activeConfig = moduleConfig ?? fallbackConfig

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const sourceItems = apiItems

  const treeNodes = useMemo(() => buildTree(sourceItems), [sourceItems])
  const sortedTree = useMemo(
    () => sortTree(treeNodes, sortConfig.key, sortConfig.direction),
    [treeNodes, sortConfig],
  )
  const filteredTree = useMemo(
    () => filterTree(sortedTree, searchQuery, searchField, matchExact),
    [sortedTree, searchQuery, searchField, matchExact],
  )

  const isSearchActive = searchQuery.trim().length > 0

  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const setAllExpanded = (expanded: boolean) => {
    const next: Record<string, boolean> = {}
    const visit = (nodes: TreeNode[]) => {
      nodes.forEach((node) => {
        next[node.id] = expanded
        if (node.children.length > 0) {
          visit(node.children)
        }
      })
    }
    visit(treeNodes)
    setExpandedNodes(next)
  }

  const renderTreeRows = (nodes: TreeNode[], depth: number, rowIndex: { value: number }) => {
    const rows: React.ReactNode[] = []

    nodes.forEach((node) => {
      rowIndex.value += 1
      const hasChildren = node.children.length > 0
      const isExpanded = isSearchActive ? true : expandedNodes[node.id] ?? false

      rows.push(
        <tr
          key={node.id}
          className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
        >
          {activeConfig.columns.map((col) => {
            const value = getFieldValue(node.item, col.key)
            const isNameColumn = col.key === 'nama'
            const content =
              col.key === 'id' ? (
                rowIndex.value
              ) : col.key === 'status' ? (
                <span
                  className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                    String(value).toLowerCase() === 'aktif'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-orange-100 text-orange-700'
                  }`}
                >
                  {String(value)}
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
                  {String(value ?? '')}
                </span>
              )

            return (
              <td
                key={`${node.id}-${col.key}`}
                className={`px-6 py-4 ${
                  col.align === 'center' ? 'text-center' : ''
                } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
              >
                {isNameColumn ? (
                  <div
                    className="flex items-center gap-2"
                    style={{ paddingLeft: `${depth * 16}px` }}
                  >
                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={() => toggleNode(node.id)}
                        className={`p-1 rounded ${
                          isDarkMode ? 'hover:bg-slate-600' : 'hover:bg-gray-200'
                        }`}
                        aria-label="Toggle node"
                      >
                        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </button>
                    ) : (
                      <span className="w-[22px]" />
                    )}
                    {content}
                  </div>
                ) : (
                  content
                )}
              </td>
            )
          })}
          <td className="px-6 py-4 text-right">
            <div className="flex justify-end items-center gap-1">
              <button
                onClick={() => handleEdit(String(node.item.idupt ?? ''))}
                disabled={isSubmitting || !node.item.idupt}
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
                onClick={() => handleDelete(String(node.item.idupt ?? ''))}
                disabled={isSubmitting || !node.item.idupt}
                className={`p-2 rounded-lg transition-all duration-200 group ${
                  isDarkMode
                    ? 'text-red-400 hover:bg-red-400/10'
                    : 'text-red-600 hover:bg-red-50'
                } disabled:opacity-60`}
                title="Hapus Data"
              >
                <Trash2 size={18} className="group-hover:scale-110 transition-transform" />
              </button>
            </div>
          </td>
        </tr>,
      )

      if (hasChildren && isExpanded) {
        rows.push(...renderTreeRows(node.children, depth + 1, rowIndex))
      }
    })

    return rows
  }

  const treeRows = renderTreeRows(filteredTree, 0, { value: 0 })

  const subtitleContent = `Kelola ${title} dan statusnya`
  const isEditing = editingId !== null

  const loadData = async () => {
    setModuleConfig(null)
    try {
      const data = await loadAllUpts()
      const normalized = normalizeApiConfig(data)
      setModuleConfig(
        normalized ?? (isModuleConfig(data) ? data : fallbackConfig),
      )
      setApiItems(Array.isArray(data) ? data : [])
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal memuat data SKPD.')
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

  useEffect(() => {
    if (isEditing) return
    const parentId = formState.idparent.trim()
    if (!parentId) {
      return
    }
    const parent = parentList.find((item) => String(item.idupt ?? '') === parentId)
    if (!parent?.kdlevel) {
      return
    }
    const nextLevel = Number(parent.kdlevel) + 1
    if (Number.isNaN(nextLevel)) {
      return
    }
    const nextValue = String(nextLevel)
    if (formState.kdlevel === nextValue) {
      return
    }
    setFormState((prev) => ({ ...prev, kdlevel: nextValue }))
  }, [formState.idparent, formState.kdlevel, isEditing, parentList])

  useEffect(() => {
    if (isEditing) return
    const parentId = formState.idparent.trim()
    if (!parentId) {
      return
    }
    const parent = parentList.find((item) => String(item.idupt ?? '') === parentId)
    const parentKode = parent?.kdupt?.trim()
    if (!parentKode) {
      return
    }

    const normalizedPrefix = parentKode.endsWith('.') ? parentKode : `${parentKode}.`
    if (formState.kdupt.startsWith(normalizedPrefix)) {
      return
    }
    setFormState((prev) => ({ ...prev, kdupt: normalizedPrefix }))
  }, [formState.idparent, formState.kdupt, isEditing, parentList])

  useEffect(() => {
    if (isEditing) return
    const parentId = formState.idparent.trim()
    if (!parentId) {
      return
    }
    const parent = parentList.find((item) => String(item.idupt ?? '') === parentId)
    if (parent?.upt_type?.trim() !== 'H') {
      return
    }
    if (formState.upt_type === 'D') {
      return
    }
    setFormState((prev) => ({ ...prev, upt_type: 'D' }))
  }, [formState.idparent, formState.upt_type, isEditing, parentList])

  const handleEdit = (rowId: string) => {
    const targetId = rowId.trim()
    const item = apiItems.find((entry) => String(entry.idupt ?? '') === targetId)
    setEditingId(targetId || null)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleDelete = async (rowId: string) => {
    const targetId = rowId.trim()
    if (!targetId) return
    if (!window.confirm('Hapus data SKPD UPT ini?')) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await masterUptApi.remove(requireAuth(), targetId)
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
      const parent = apiItems.find((item) => String(item.idupt) === formState.idparent)
      if (String(parent?.status) === '0') throw new Error('Induk UPT tidak aktif.')
      if (isEditing && editingId) {
        const payload = buildPayload(formState)
        await masterUptApi.update(requireAuth(), editingId, payload)
      } else {
        const payload = buildPayload(formState)
        await masterUptApi.create(requireAuth(), payload)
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
                  Induk UPT
                </label>
                <select
                  value={formState.idparent}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      idparent: event.target.value,
                    }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih Induk UPT</option>
                  {parentList.map((parent) => (
                    <option key={parent.idupt ?? ''} value={String(parent.idupt ?? '')}>
                      {buildUptLabel(parent)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Kode UPT
                </label>
                <input
                  type="text"
                  required maxLength={15}
                  value={formState.kdupt}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kdupt: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan kode UPT"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Nama UPT
                </label>
                <input
                  type="text"
                  required maxLength={200}
                  value={formState.nmupt}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, nmupt: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan nama UPT"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Akronim
                </label>
                <input
                  type="text"
                  required maxLength={50}
                  value={formState.akroupt}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, akroupt: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan akronim"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Telepon
                </label>
                <input
                  type="text"
                  maxLength={50}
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
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Alamat
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={formState.alamat}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, alamat: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                  placeholder="Masukkan alamat"
                />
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
                  {bankList.map((bank) => {
                    const label = buildBankLabel(bank) || 'Bank'
                    return (
                      <option key={bank.idbank ?? label} value={String(bank.idbank ?? '')}>
                        {label}
                      </option>
                    )
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  ID Kab/Kota
                </label>
                <select
                  value={formState.idkabkota}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, idkabkota: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih kab/kota</option>
                  {kabKotaList.map((item) => (
                    <option
                      key={item.idkabkota ?? `${item.kdkabkota ?? ''}-${item.nmkabkota ?? ''}`}
                      value={String(item.idkabkota ?? '')}
                    >
                      {`${item.kdkabkota ?? ''} - ${item.nmkabkota ?? ''}`.trim()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Kepala
                </label>
                <select
                  value={formState.kepala}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, kepala: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">{kauptList.length ? 'Pilih kepala' : 'Data Kepala UPT belum tersedia'}</option>
                  {kepalaOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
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
                  {coordinatorList.map((item) => (
                    <option key={item.idupt ?? ''} value={String(item.idupt ?? '')}>
                      {buildUptLabel(item)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  Bendahara
                </label>
                <select
                  value={formState.bendahara}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, bendahara: event.target.value }))
                  }
                  className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-white'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <option value="">Pilih bendahara</option>
                  {bendaharaOptions.map((option) => (
                    <option key={option.idbend} value={option.idbend}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                  No Rekening
                </label>
                <input
                  type="text"
                  value={formState.norekb}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, norekb: event.target.value }))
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

      {submitError ? <div role="alert" className="text-sm text-red-500">{submitError}</div> : null}
      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
        noPadding
        isDarkMode={isDarkMode}
      >
        <div
          className={`px-6 py-4 border-b flex items-center gap-2 ${
            isDarkMode ? 'border-slate-700' : 'border-gray-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setAllExpanded(true)}
            className={`px-3 py-2 rounded-md text-xs font-bold border transition-colors ${
              isDarkMode
                ? 'border-slate-600 text-slate-200 hover:bg-slate-700'
                : 'border-gray-300 text-gray-600 hover:bg-gray-100'
            }`}
          >
            Expand
          </button>
          <button
            type="button"
            onClick={() => setAllExpanded(false)}
            className={`px-3 py-2 rounded-md text-xs font-bold border transition-colors ${
              isDarkMode
                ? 'border-slate-600 text-slate-200 hover:bg-slate-700'
                : 'border-gray-300 text-gray-600 hover:bg-gray-100'
            }`}
          >
            Collapse
          </button>
        </div>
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
              {treeRows.length > 0 ? (
                treeRows
              ) : (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-6 text-center text-sm ${
                      isDarkMode ? 'text-gray-400' : 'text-gray-500'
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  )
}
