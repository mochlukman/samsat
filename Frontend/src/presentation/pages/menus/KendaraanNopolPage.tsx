import { Edit, Filter, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { appUserMe, getStoredAuth } from '../../../Api/appuser'
import {
  appGroupUserApi,
  type AppGroupUserRead,
} from '../../../Api/appgroupuser'
import {
  masterWpApi,
  type MasterWp,
  type MasterWpListParams,
} from '../../../Api/masterwp'
import { simeriPendaftaranApi } from '../../../Api/simeriPendaftaran'
import { formatNopol, parseNopol } from '../../../Api/masterwpDummy'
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

const title = 'Perubahan Nopol'

const columns: ModuleColumn[] = [
  { key: 'nopol', label: 'Nopol' },
  { key: 'tnk', label: 'TNK (Warna Plat)', align: 'center' },
  { key: 'pemilik', label: 'Pemilik' },
  { key: 'wilayah', label: 'Wilayah' },
  { key: 'noLama', label: 'No. Lama', align: 'center' },
  { key: 'jenis', label: 'Jenis' },
]

const plateColorByCode: Record<string, string> = {
  H: 'Hitam',
  K: 'Kuning',
  M: 'Merah',
  P: 'Putih',
}

const toRow = (wp: MasterWp): Record<string, string | number> => ({
  id: wp.idwp ?? '',
  nopol: formatNopol(wp),
  tnk: `${wp.kdplat ?? ''}${wp.kdplat ? ` (${plateColorByCode[String(wp.kdplat).toUpperCase()] ?? String(wp.kdplat)})` : ''}`,
  pemilik: wp.namabadan || wp.namapemilik || '',
  wilayah: wp.nmkabkota || wp.alamat || '',
  noLama: wp.nopollama ?? '',
  jenis: wp.jnskendid ?? '',
  keteblokir: wp.keteblokir ?? '',
  groupblokir: wp.groupblokir ?? '',
  status: wp.status ?? '',
  stblokir: String(wp.stblokir ?? ''),
  sdstnk: wp.sdstnk ?? '',
  akhirskp: wp.akhirskp ?? '',
})

const toModuleConfig = (list: MasterWp[]): ModuleConfig => ({
  columns,
  data: list.map(toRow),
})

const emptyConfig: ModuleConfig = { columns, data: [] }

const parsePlateParts = (value: string) => {
  const parsed = parseNopol(value)
  return {
    prefix: parsed?.kodepolisi ?? '',
    number: parsed?.objekbadanno ?? '',
    suffix: parsed?.kodelokasi ?? '',
  }
}

const hasValue = (value: unknown) =>
  typeof value === 'string' ? value.trim() !== '' : value !== null && value !== undefined

const parseDateOnly = (value: string | null | undefined): Date | null => {
  if (!value || !value.trim()) return null
  const normalized = value.trim().slice(0, 10)
  const date = new Date(`${normalized}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

const hasBlockedStatus = (wp: MasterWp) => {
  if (String(wp.stblokir ?? '') === '1' || String(wp.status ?? '') === '0') return true
  if (hasValue(wp.keteblokir) || hasValue(wp.groupblokir)) return true
  const status = String(wp.status ?? '').trim().toUpperCase()
  return status === 'B' || status === '2' || status.includes('BLOKIR')
}

const hasTaxArrearsOrNearDue = (wp: MasterWp) => {
  const dueDate = parseDateOnly(wp.sdstnk) ?? parseDateOnly(wp.akhirskp)
  if (!dueDate) return false
  const today = new Date()
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )
  const msDiff = dueDate.getTime() - todayDate.getTime()
  const dayDiff = Math.floor(msDiff / (1000 * 60 * 60 * 24))
  if (dayDiff < 0) return true
  return dayDiff <= 60
}

const toApiSearchParams = (input: {
  searchQuery: string
  isMatch: boolean
  page: number
  limit: number
  sort: SortConfig
}): MasterWpListParams => {
  const trimmedQuery = input.searchQuery.trim()
  const params: MasterWpListParams = {
    page: input.page,
    limit: input.limit,
    ordering: `${input.sort.direction === 'desc' ? '-' : ''}${({ nopol: 'objekbadanno', tnk: 'kdplat', pemilik: 'namabadan', wilayah: 'nmkabkota', noLama: 'nopollama', jenis: 'jnskendid' } as Record<string, string>)[input.sort.key] ?? 'idwp'}`,
  }
  if (!trimmedQuery) return params
  params.is_match = input.isMatch
  params.objekbadanno = trimmedQuery.replace(/\s+/g, '').toUpperCase()
  return params
}

export const KendaraanNopolPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialPage = Math.max(
    1,
    Number.parseInt(searchParams.get('page') ?? '1', 10) || 1,
  )

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'nopol',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('nopol')
  const [matchExact, setMatchExact] = useState(false)
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [total, setTotal] = useState(0)
  const [resolvedPage, setResolvedPage] = useState<number | null>(null)
  const [sourceItems, setSourceItems] = useState<MasterWp[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editPlateState, setEditPlateState] = useState<{
    id: string
    nopolLama: string
    prefix: string
    number: string
    suffix: string
  } | null>(null)
  const [isValidatingNopol, setIsValidatingNopol] = useState(false)
  const [nopolValidationMessage, setNopolValidationMessage] = useState<string | null>(null)
  const [editActionMessage, setEditActionMessage] = useState<string | null>(null)

  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null)
  const canEdit = groupPerm?.stinsert === 'Y'

  const setPageInUrl = (page: number) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(page))
    setSearchParams(next, { replace: true })
  }

  const goToPage = (page: number) => {
    const nextPage = Math.max(1, page)
    setCurrentPage(nextPage)
    setPageInUrl(nextPage)
  }

  const searchFieldOptions = useMemo(
    () => [{ label: 'Nomor Polisi', key: 'nopol' }],
    [],
  )

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth) return

    const controller = new AbortController()

    const loadMe = async () => {
      try {
        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        })
        if (me.kdgroup) {
          const group = await appGroupUserApi.getById(auth, me.kdgroup)
          setGroupPerm(group)
        }
      } catch (error) {
        console.error('Gagal load user / group permission', error)
      }
    }

    void loadMe()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearchQuery(searchQuery), 300)
    return () => clearTimeout(handle)
  }, [searchQuery])

  useEffect(() => {
    const controller = new AbortController()

    const load = async () => {
      setIsLoading(true)
      setLoadError(null)
      try {
        const data = await masterWpApi.list(
          toApiSearchParams({
            searchQuery: debouncedSearchQuery,
            isMatch: matchExact,
            page: currentPage,
            limit: itemsPerPage,
            sort: sortConfig,
          }),
          { signal: controller.signal },
        )
        if (controller.signal.aborted) return
        const rows = data.items
        setTotal(data.total ?? rows.length)
        setResolvedPage(currentPage)
        setSourceItems(rows)
        setModuleConfig(toModuleConfig(rows))
      } catch (error) {
        if (controller.signal.aborted) return
        setSourceItems([])
        setModuleConfig(emptyConfig)
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Gagal memuat data Perubahan Nopol.',
        )
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void load()
    return () => {
      controller.abort()
    }
  }, [debouncedSearchQuery, matchExact, currentPage, itemsPerPage, sortConfig])

  const activeConfig = moduleConfig ?? emptyConfig
  const dataList = activeConfig.data

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    goToPage(1)
    setSortConfig({ key, direction })
  }

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage
  const currentItems = isLoading ? [] : dataList
  const totalPages = Math.max(1, Math.ceil(total / itemsPerPage))

  useEffect(() => {
    if (!isLoading && resolvedPage === currentPage && currentPage > totalPages) goToPage(totalPages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, totalPages, isLoading, resolvedPage])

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

  const validationController = useRef<AbortController | null>(null)
  useEffect(() => () => validationController.current?.abort(), [])

  const closeEditPlateForm = () => {
    validationController.current?.abort()
    setEditPlateState(null)
    setNopolValidationMessage(null)
    setIsValidatingNopol(false)
  }

  const handleEditClick = async (item: Record<string, string | number>) => {
    const id = String(item.id ?? '')
    if (!id) return
    setEditActionMessage(null)
    const detail = {
      keteblokir: String(item.keteblokir ?? ''),
      groupblokir: String(item.groupblokir ?? ''),
      status: String(item.status ?? ''),
      stblokir: String(item.stblokir ?? ''),
      sdstnk: String(item.sdstnk ?? ''),
      akhirskp: String(item.akhirskp ?? ''),
    } as MasterWp

    if (hasBlockedStatus(detail)) {
      setEditActionMessage(
        'Kendaraan berstatus blokir tidak dapat melakukan Perubahan Nopol atau Balik Nama Kendaraan.',
      )
      return
    }

    if (hasTaxArrearsOrNearDue(detail)) {
      setEditActionMessage(
        'Kendaraan memiliki tunggakan pajak atau mendekati jatuh tempo (1 atau 2 bulan). Harap selesaikan tunggakan pembayaran pajak dan lakukan pembayaran pajak terlebih dahulu sebelum Balik Nama atau Perubahan Nopol.',
      )
      return
    }

    const nopol = String(item.nopol ?? '')
    const parsed = parsePlateParts(nopol)
    setEditPlateState({
      id,
      nopolLama: nopol,
      prefix: parsed.prefix.slice(0, 2),
      number: '',
      suffix: '',
    })
    setNopolValidationMessage(null)
  }

  const goToNopolEditForm = async () => {
    if (!editPlateState?.id || isValidatingNopol) return
    const plate = editPlateState
    const composedNopolBaru = [plate.prefix, plate.number, plate.suffix].map((part) => part.trim().toUpperCase()).join(' ')
    const parsed = parseNopol(composedNopolBaru)
    if (!plate.number || !plate.suffix || !parsed || plate.number.length > 4 || plate.suffix.length > 3) {
      setNopolValidationMessage('Nopol baru wajib diisi lengkap dengan format yang benar.')
      return
    }
    if (composedNopolBaru.replace(/\s+/g, '') === plate.nopolLama.replace(/\s+/g, '').toUpperCase()) {
      setNopolValidationMessage('Nopol baru harus berbeda dari nopol lama.')
      return
    }
    validationController.current?.abort()
    const controller = new AbortController()
    validationController.current = controller
    setNopolValidationMessage(null)
    setIsValidatingNopol(true)
    try {
      const fetched = await simeriPendaftaranApi.getByObjekbadanno(composedNopolBaru, { signal: controller.signal })
      if (controller.signal.aborted) return
      navigate(`/kendaraan/kendaraan-nopol/edit/${plate.id}?page=${currentPage}`, {
        state: {
          masterWp: sourceItems.find((item) => String(item.idwp ?? '') === plate.id) ?? null,
          simeriWp: fetched,
          simeriNotFound: !fetched,
          nopolWarning: !fetched ? 'Data nopol baru tidak ditemukan di SIM-ERI. Form diisi dengan data nopol lama. Periksa dan lengkapi data secara manual sebelum menyimpan.' : null,
          nopolBaru: composedNopolBaru,
          nopolLama: plate.nopolLama,
        },
      })
    } catch (error) {
      if (controller.signal.aborted) return
      setNopolValidationMessage(error instanceof Error ? error.message : 'Gagal memeriksa nopol di SIM-ERI. Silakan coba kembali.')
    } finally {
      if (!controller.signal.aborted) setIsValidatingNopol(false)
    }
  }

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode
            ? 'bg-slate-800 border-slate-700'
            : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(event) => {
              setSearchField(event.target.value)
              goToPage(1)
            }}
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
                goToPage(1)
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
              onChange={(event) => {
                setMatchExact(event.target.checked)
                goToPage(1)
              }}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={`Manajemen data ${title} aktif`}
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
                goToPage(1)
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
        {editActionMessage ? (
          <div
            className={`px-6 py-3 text-sm font-semibold ${
              isDarkMode ? 'text-red-300' : 'text-red-600'
            }`}
          >
            {editActionMessage}
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? 'bg-slate-700 text-gray-300'
                  : 'bg-gray-50 text-gray-500'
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
            <tbody
              className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}
            >
              {isLoading && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                  >
                    Loading...
                  </td>
                </tr>
              ) : null}
              {!isLoading && loadError ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-red-300' : 'text-red-600'}`}
                  >
                    {loadError}
                  </td>
                </tr>
              ) : null}
              {!isLoading && !loadError && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item, idx) => (
                <tr
                  key={String(item.id ?? `nopol-${idx}`)}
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
                    <div className="flex justify-end gap-2">
                      {canEdit ? (
                        <button
                          onClick={() => void handleEditClick(item)}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-amber-400 hover:bg-amber-400/10'
                              : 'text-black-600 hover:bg-black-50'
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
            {currentItems.length > 0
              ? indexOfFirstItem + currentItems.length
              : 0}{' '}
            dari {total} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={isLoading || currentPage === 1}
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
                onClick={() => goToPage(page)}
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
              onClick={() => goToPage(currentPage + 1)}
              disabled={isLoading || currentPage === totalPages}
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
      </SectionCard>

      {editPlateState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={closeEditPlateForm}
            className="absolute inset-0 bg-black/50"
            aria-label="Tutup form perubahan nopol"
          />
          <div
            className={`relative w-full max-w-5xl rounded-lg border shadow-2xl ${
              isDarkMode
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className={`${isDarkMode ? 'bg-blue-900/60' : 'bg-blue-100'} px-4 py-2 text-center text-sm font-bold`}>
              Perubahan Nomor Polisi
            </div>
            <div className="grid grid-cols-1 md:grid-cols-6 border-t border-slate-700/40">
              <div className="px-4 py-3 text-sm font-semibold md:col-span-1">Nopol Baru <span className="text-red-500">*</span></div>
              <div className="px-4 py-3 md:col-span-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editPlateState.prefix}
                    readOnly
                    maxLength={2}
                    className={`w-20 rounded border px-2 py-1 text-sm uppercase outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-800 border-slate-600 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <input
                    type="text"
                    value={editPlateState.number}
                    disabled={isValidatingNopol}
                    required
                    maxLength={4}
                    onChange={(event) =>
                      setEditPlateState((prev) =>
                        prev
                          ? {
                              ...prev,
                              number: event.target.value.replace(/[^0-9]/g, ''),
                            }
                          : prev,
                      )
                    }
                    onInput={() => setNopolValidationMessage(null)}
                    className={`w-24 rounded border px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-800 border-slate-600 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <input
                    type="text"
                    value={editPlateState.suffix}
                    disabled={isValidatingNopol}
                    required
                    maxLength={3}
                    onChange={(event) =>
                      setEditPlateState((prev) =>
                        prev
                          ? {
                              ...prev,
                              suffix: event.target.value
                                .toUpperCase()
                                .replace(/[^A-Z]/g, ''),
                            }
                          : prev,
                      )
                    }
                    onInput={() => setNopolValidationMessage(null)}
                    className={`w-20 rounded border px-2 py-1 text-sm uppercase outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-800 border-slate-600 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>
              <div className="px-4 py-3 text-sm font-semibold md:col-span-1">Nopol Lama</div>
              <div className="px-4 py-3 text-sm font-mono md:col-span-2">
                {editPlateState.nopolLama || '-'}
              </div>
            </div>
            {nopolValidationMessage ? (
              <div role="alert" className="px-4 py-2 text-xs font-semibold text-red-400">
                {nopolValidationMessage}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 border-t border-slate-700/40 px-4 py-3">
              <button
                type="button"
                onClick={() => void goToNopolEditForm()}
                disabled={isValidatingNopol}
                className="rounded border border-blue-500 px-4 py-1 text-xs font-bold uppercase tracking-wide text-blue-400 hover:bg-blue-500/10"
              >
                {isValidatingNopol ? 'Memeriksa...' : 'Lanjutkan'}
              </button>
              <button
                type="button"
                onClick={closeEditPlateForm}
                className={`rounded border px-4 py-1 text-xs font-bold uppercase tracking-wide ${
                  isDarkMode
                    ? 'border-slate-600 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
