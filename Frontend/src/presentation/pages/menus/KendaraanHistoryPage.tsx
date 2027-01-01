import { Calendar, Eye, Filter, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { masterHistoryApi } from '../../../Api/masterhistory'
import { formatNopol } from '../../../Api/masterwpDummy'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ModuleColumn = {
  key: string
  label: string
  align?: 'center'
}

type HistoryApiItem = {
  idhistory?: string | number | null
  id?: string | number | null
  idwp?: string | number | null
  nopol?: string | null
  nopolbaru?: string | null
  nopol_baru?: string | null
  objekbadanno?: string | null
  kodepolisi?: string | null
  kodelokasi?: string | null
  kdplat?: string | null
  warnaplat?: string | null
  warna_plat?: string | null
  warna?: string | null
  pemilik?: string | null
  nama_pemilik?: string | null
  namapemilik?: string | null
  namabadan?: string | null
  nik?: string | null
  nikpemilik?: string | null
  idktp?: string | number | null
  wilayah?: string | null
  nmkabkota?: string | null
  alamat?: string | null
  kelurahan?: string | null
  nmkelurahan?: string | null
  idkelurahan?: string | number | null
  kecamatan?: string | null
  nmkecamatan?: string | null
  idkecamatan?: string | number | null
  no_lama?: string | null
  nopollama?: string | null
  jenis?: string | null
  nmhist?: string | null
  kdhist?: string | null
  dateupdhist?: string | null
  jnskendid?: string | null
  no_stnk?: string | null
  nostnkb?: string | null
  no_bpkb?: string | null
  nobpkb?: string | null
  tgl_faktur?: string | null
  tgljualbeli?: string | null
  tgl_daftar?: string | null
  tgldaftar?: string | null
  updated_at?: string | null
  update?: string | null
  rangka?: string | null
  no_rangka?: string | null
  norangka?: string | null
  mesin?: string | null
  no_mesin?: string | null
  nomesin?: string | null
  blokir?: string | null
  keteblokir?: string | null
}

type HistoryRow = {
  id: string
  nopol: string
  tnk: string
  pemilik: string
  wilayah: string
  noLama: string
  jenis: string
  update: string
  rangka: string
  mesin: string
  blokir: string
  updateTimestamp: number
  nik: string
  alamat: string
  kelurahan: string
  kecamatan: string
  noStnk: string
  noBpkb: string
  tglFaktur: string
  tglDaftar: string
  noRangka: string
  noMesin: string
  warna: string
}

const title = 'History Kendaraan'

const columns: ModuleColumn[] = [
  { key: 'nopol', label: 'Nopol' },
  { key: 'tnk', label: 'TNK (Warna Plat)', align: 'center' },
  { key: 'pemilik', label: 'Pemilik' },
  { key: 'wilayah', label: 'Wilayah' },
  { key: 'noLama', label: 'No. Lama', align: 'center' },
  { key: 'jenis', label: 'Jenis Riwayat' },
  { key: 'update', label: 'Update', align: 'center' },
  { key: 'rangka', label: 'Rangka' },
  { key: 'mesin', label: 'Mesin' },
  { key: 'blokir', label: 'Blokir', align: 'center' },
]

const plateColorByCode: Record<string, string> = {
  H: 'Hitam',
  K: 'Kuning',
  M: 'Merah',
  P: 'Putih',
}

const toKey = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

const normalizeNopol = (value: string) => value.replace(/\s+/g, '').toUpperCase()

const buildNopol = (item: HistoryApiItem) => {
  const direct = toKey(item.nopol ?? item.nopol_baru ?? item.nopolbaru)
  if (direct) return normalizeNopol(direct)
  return formatNopol({
    kodepolisi: toKey(item.kodepolisi),
    objekbadanno: toKey(item.objekbadanno),
    kodelokasi: toKey(item.kodelokasi),
  })
}

const toRow = (item: HistoryApiItem, idx: number): HistoryRow => {
  const kdplat = toKey(item.kdplat).toUpperCase()
  const warnaPlat =
    toKey(item.warnaplat ?? item.warna_plat ?? item.warna) ||
    plateColorByCode[kdplat] ||
    ''
  const updateValue = toKey(item.dateupdhist ?? item.update ?? item.updated_at)
  const parsedUpdate = Date.parse(updateValue)
  return {
    id: toKey(item.idhistory ?? item.id) || `row-${idx + 1}`,
    nopol: buildNopol(item),
    tnk: kdplat ? `${kdplat}${warnaPlat ? ` (${warnaPlat})` : ''}` : warnaPlat,
    pemilik: [item.pemilik, item.nama_pemilik, item.namapemilik, item.namabadan].map(toKey).find(Boolean) || '-',
    wilayah: toKey(item.wilayah ?? item.nmkabkota ?? item.alamat),
    noLama: toKey(item.no_lama ?? item.nopollama),
    jenis: toKey(item.nmhist) || toKey(item.kdhist) || '-',
    update: updateValue,
    rangka: toKey(item.rangka ?? item.no_rangka ?? item.norangka),
    mesin: toKey(item.mesin ?? item.no_mesin ?? item.nomesin),
    blokir: toKey(item.blokir ?? item.keteblokir),
    updateTimestamp: Number.isFinite(parsedUpdate) ? parsedUpdate : 0,
    nik: toKey(item.nik ?? item.nikpemilik ?? item.idktp),
    alamat: toKey(item.alamat),
    kelurahan: toKey(item.kelurahan ?? item.nmkelurahan ?? item.idkelurahan),
    kecamatan: toKey(item.kecamatan ?? item.nmkecamatan ?? item.idkecamatan),
    noStnk: toKey(item.no_stnk ?? item.nostnkb),
    noBpkb: toKey(item.no_bpkb ?? item.nobpkb),
    tglFaktur: toKey(item.tgl_faktur ?? item.tgljualbeli),
    tglDaftar: toKey(item.tgl_daftar ?? item.tgldaftar),
    noRangka: toKey(item.no_rangka ?? item.norangka),
    noMesin: toKey(item.no_mesin ?? item.nomesin),
    warna: toKey(item.warna),
  }
}

const isDateSearchField = (field: string) =>
  field === 'tglFaktur' || field === 'tglDaftar'

const normalizeDateValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : ''

export const KendaraanHistoryPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialPage = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'update',
    direction: 'desc',
  })
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('nopol')
  const [matchExact, setMatchExact] = useState(false)
  const [rows, setRows] = useState<HistoryRow[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [isCounting, setIsCounting] = useState(true)
  const [countError, setCountError] = useState<string | null>(null)
  const [countRetry, setCountRetry] = useState(0)
  const [resolvedPage, setResolvedPage] = useState<number | null>(null)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [detailRows, setDetailRows] = useState<HistoryRow[]>([])
  const [detailPage, setDetailPage] = useState(1)
  const [detailTotal, setDetailTotal] = useState(0)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [selectedHistoryNopol, setSelectedHistoryNopol] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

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
    () => [
      { label: 'Nomor Polisi', key: 'nopol' },
      { label: 'Nomor Lama', key: 'noLama' },
      { label: 'Nama Pemilik', key: 'pemilik' },
      { label: 'NIK/KTP', key: 'nik' },
      { label: 'Alamat', key: 'alamat' },
      { label: 'Kelurahan', key: 'kelurahan' },
      { label: 'Kecamatan', key: 'kecamatan' },
      { label: 'Wilayah', key: 'wilayah' },
      { label: 'Nomor STNK', key: 'noStnk' },
      { label: 'No BPKB', key: 'noBpkb' },
      { label: 'Tgl Faktur', key: 'tglFaktur' },
      { label: 'Tgl Daftar', key: 'tglDaftar' },
      { label: 'No Rangka', key: 'noRangka' },
      { label: 'No Mesin', key: 'noMesin' },
      { label: 'Warna', key: 'warna' },
    ],
    [],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setLoadError(null)
    void masterHistoryApi.page({
      page: currentPage, limit: itemsPerPage, search: debouncedSearch,
      latest_per_nopol: true,
      include_total: false,
      search_field: searchField, match_exact: matchExact,
      sort_by: sortConfig.key || 'update', sort_direction: sortConfig.direction,
    }, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return
      setRows(result.items.map(toRow))
      setHasMore(result.has_more ?? result.items.length === itemsPerPage)
      setResolvedPage(currentPage)
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      setRows([])
      setHasMore(false)
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat riwayat kendaraan.')
    }).finally(() => {
      if (!controller.signal.aborted) setIsLoading(false)
    })
    return () => controller.abort()
  }, [currentPage, itemsPerPage, debouncedSearch, searchField, matchExact, sortConfig])

  useEffect(() => {
    const controller = new AbortController()
    setTotal(null)
    setIsCounting(true)
    setCountError(null)
    void masterHistoryApi.page({
      page: 1, limit: 1, search: debouncedSearch,
      latest_per_nopol: true, count_only: true,
      search_field: searchField, match_exact: matchExact,
    }, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return
      if (result.total === null) throw new Error('Total data belum tersedia.')
      setTotal(result.total)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setCountError(error instanceof Error ? error.message : 'Total data belum tersedia.')
    }).finally(() => {
      if (!controller.signal.aborted) setIsCounting(false)
    })
    return () => controller.abort()
  }, [debouncedSearch, searchField, matchExact, countRetry])

  useEffect(() => {
    if (!selectedHistoryNopol) return
    const controller = new AbortController()
    setDetailLoading(true)
    setDetailError(null)
    void masterHistoryApi.page({
      page: detailPage, limit: 20, nopol: selectedHistoryNopol,
      latest_per_nopol: false,
      sort_by: 'update', sort_direction: 'desc',
    }, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return
      setDetailRows(result.items.map(toRow))
      setDetailTotal(result.total ?? 0)
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      setDetailRows([])
      setDetailTotal(0)
      setDetailError(error instanceof Error ? error.message : 'Gagal memuat detail riwayat.')
    }).finally(() => {
      if (!controller.signal.aborted) setDetailLoading(false)
    })
    return () => controller.abort()
  }, [selectedHistoryNopol, detailPage])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc'
    goToPage(1)
    setSortConfig({ key, direction })
  }

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage
  const currentItems = isLoading ? [] : rows
  const totalPages = Math.max(1, Math.ceil((total ?? 0) / itemsPerPage))

  useEffect(() => {
    if (total !== null && !isLoading && resolvedPage === currentPage && currentPage > totalPages) goToPage(totalPages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, totalPages, isLoading, resolvedPage, total])

  const visiblePages = useMemo(() => {
    if (total === null) return [currentPage]
    const maxVisible = 3
    if (totalPages <= maxVisible) return Array.from({ length: totalPages }, (_, idx) => idx + 1)
    const start = Math.min(Math.max(1, currentPage - 1), totalPages - (maxVisible - 1))
    return Array.from({ length: maxVisible }, (_, idx) => start + idx)
  }, [currentPage, totalPages, total])

  const selectedHistory = detailLoading ? [] : detailRows
  const latestHistory = detailPage === 1 ? selectedHistory[0] : null
  const isDateSearch = isDateSearchField(searchField)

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
            onChange={(event) => {
              const nextField = event.target.value
              setSearchField(nextField)
              if (isDateSearchField(nextField)) {
                setSearchQuery((prev) => normalizeDateValue(prev))
              }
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
            {isDateSearch ? (
              <Calendar
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                  isDarkMode ? 'text-white' : 'text-black'
                }`}
                size={16}
              />
            ) : (
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            )}
            <input
              type={isDateSearch ? 'date' : 'text'}
              placeholder={isDateSearch ? undefined : `Cari data ${title}...`}
              aria-label={isDateSearch ? 'Cari berdasarkan tanggal' : `Cari data ${title}`}
              style={isDateSearch ? { colorScheme: isDarkMode ? 'dark' : 'light' } : undefined}
              value={isDateSearch ? normalizeDateValue(searchQuery) : searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                goToPage(1)
              }}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>
          <button
            aria-label="Filter"
            className={`p-2 border rounded-md ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}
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
        subtitle={`Manajemen data ${title}`}
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value))
                goToPage(1)
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-700'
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
        <div className="overflow-x-auto relative">
          <table className="w-full min-w-[1600px] text-left">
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
                <th
                  className={`px-6 py-3 text-right sticky right-0 z-20 min-w-[110px] border-l ${
                    isDarkMode ? 'bg-slate-700' : 'bg-gray-50'
                  } ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {isLoading && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                  >
                    Loading...
                  </td>
                </tr>
              ) : null}
              {!isLoading && loadError ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-red-300' : 'text-red-600'}`}
                  >
                    {loadError}
                  </td>
                </tr>
              ) : null}
              {!isLoading && !loadError && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item, idx) => (
                <tr
                  key={item.id || `history-${idx}`}
                  className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-6 py-4 text-xs ${col.align === 'center' ? 'text-center' : ''} ${
                        isDarkMode ? 'text-gray-300' : 'text-gray-600'
                      }`}
                    >
                      {String(item[col.key as keyof HistoryRow] ?? '')}
                    </td>
                  ))}
                  <td
                    className={`px-6 py-4 text-right sticky right-0 z-20 min-w-[110px] border-l ${
                      isDarkMode
                        ? 'bg-slate-800 border-slate-700'
                        : 'bg-white border-gray-100'
                    }`}
                  >
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setDetailRows([])
                          setDetailTotal(0)
                          setDetailPage(1)
                          setSelectedHistoryNopol(normalizeNopol(item.nopol))
                        }}
                        className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode ? 'text-blue-300 hover:bg-blue-400/10' : 'text-blue-600 hover:bg-blue-50'
                        }`}
                        title="Detail Riwayat"
                      >
                        <Eye size={18} className="group-hover:scale-110 transition-transform" />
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
            {currentItems.length > 0 ? indexOfFirstItem + currentItems.length : 0}
            {total !== null ? ` dari ${total} data` : isCounting ? ' · Menghitung total...' : ' · Total belum tersedia'}
            {countError && (
              <button type="button" onClick={() => setCountRetry((value) => value + 1)} className="ml-2 text-blue-500 underline" title={countError}>Hitung ulang</button>
            )}
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={isLoading || currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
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
              disabled={isLoading || (total === null ? !hasMore : currentPage >= totalPages)}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Berikutnya
            </button>
          </div>
        </div>

        {selectedHistoryNopol ? (
          <div className={`px-6 py-6 border-t space-y-4 ${isDarkMode ? 'border-slate-700' : 'border-gray-100'}`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className={`text-sm font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                Detail Riwayat Kendaraan: {latestHistory?.nopol || selectedHistoryNopol}
              </h3>
              <button
                onClick={() => setSelectedHistoryNopol(null)}
                className={`text-xs font-semibold px-3 py-1 rounded border ${
                  isDarkMode
                    ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                    : 'border-gray-300 text-gray-600 hover:bg-gray-100'
                }`}
              >
                Tutup Detail
              </button>
            </div>

            {latestHistory ? (
              <div
                className={`rounded-lg border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs ${
                  isDarkMode ? 'border-slate-600 bg-slate-800/40 text-slate-200' : 'border-gray-200 bg-gray-50 text-gray-700'
                }`}
              >
                <div>
                  <span className="font-semibold">Pemilik Terakhir:</span> {latestHistory.pemilik || '-'}
                </div>
                <div>
                  <span className="font-semibold">Wilayah Terakhir:</span> {latestHistory.wilayah || '-'}
                </div>
                <div>
                  <span className="font-semibold">Status Blokir Terakhir:</span> {latestHistory.blokir || '-'}
                </div>
                <div>
                  <span className="font-semibold">Rangka Terakhir:</span> {latestHistory.rangka || '-'}
                </div>
                <div>
                  <span className="font-semibold">Mesin Terakhir:</span> {latestHistory.mesin || '-'}
                </div>
                <div>
                  <span className="font-semibold">Update Terakhir:</span> {latestHistory.update || '-'}
                </div>
              </div>
            ) : null}

            <div className={`rounded-lg border ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}>
              <div className={`px-4 py-2 text-xs font-bold uppercase ${isDarkMode ? 'bg-slate-700 text-slate-200' : 'bg-gray-100 text-gray-600'}`}>
                Riwayat Kendaraan (Terbaru Dahulu)
              </div>
              <div className="flex items-center justify-between px-4 py-2 text-xs">
                <span>{detailTotal} riwayat · Halaman {detailPage} / {Math.max(1, Math.ceil(detailTotal / 20))}</span>
                <div className="flex gap-3">
                  <button disabled={detailLoading || detailPage === 1} onClick={() => setDetailPage((page) => page - 1)} className="disabled:opacity-50">Sebelumnya</button>
                  <button disabled={detailLoading || detailPage * 20 >= detailTotal} onClick={() => setDetailPage((page) => page + 1)} className="disabled:opacity-50">Berikutnya</button>
                </div>
              </div>
              <div className="max-h-72 overflow-auto divide-y divide-gray-200 dark:divide-slate-700">
                {detailLoading && <p className="px-4 py-3 text-xs" role="status">Memuat detail riwayat...</p>}
                {detailError && <p className="px-4 py-3 text-xs text-red-500" role="alert">{detailError}</p>}
                {!detailLoading && !detailError && selectedHistory.length === 0 && <p className="px-4 py-3 text-xs">Tidak ada riwayat.</p>}
                {selectedHistory.map((history, index) => (
                  <div key={`${history.id}-${history.update}-${index}`} className="px-4 py-3 text-xs">
                    <div className={`font-semibold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                      {history.update || `Riwayat #${index + 1}`}
                    </div>
                    <div className={isDarkMode ? 'text-slate-300' : 'text-gray-600'}>
                      Pemilik: {history.pemilik || '-'} | Wilayah: {history.wilayah || '-'} | No. Lama: {history.noLama || '-'}
                    </div>
                    <div className={isDarkMode ? 'text-slate-300' : 'text-gray-600'}>
                      TNK: {history.tnk || '-'} | Jenis Riwayat: {history.jenis || '-'} | Blokir: {history.blokir || '-'}
                    </div>
                    <div className={isDarkMode ? 'text-slate-300' : 'text-gray-600'}>
                      Rangka: {history.rangka || '-'} | Mesin: {history.mesin || '-'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </SectionCard>
    </div>
  )
}
