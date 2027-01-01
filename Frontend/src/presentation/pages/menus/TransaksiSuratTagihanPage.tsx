import { Calendar, Eye, Printer, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import {
  suratTagihanApi,
  type SuratTagihanEligibleTaxpayerDTO,
  type SuratTagihanListItemDTO,
  type SuratTagihanListParams,
} from '../../../Api/surat-tagihan'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const searchFields = [
  { key: 'objekbadanno', label: 'Nomor Polisi' },
  { key: 'nopollama', label: 'Nomor Lama' },
  { key: 'nomorsurat', label: 'Nomor Surat', suratOnly: true },
  { key: 'namapetugas', label: 'Nama Petugas', suratOnly: true },
  { key: 'tanggalsurat', label: 'Tanggal Surat', suratOnly: true, date: true },
  { key: 'tglreward', label: 'Tanggal Reward', suratOnly: true, date: true },
  { key: 'namapemilik', label: 'Nama Pemilik' },
  { key: 'nik', label: 'NIK / KTP' },
  { key: 'alamat', label: 'Alamat' },
  { key: 'kelurahan', label: 'Kelurahan' },
  { key: 'kecamatan', label: 'Kecamatan' },
  { key: 'akhirskp', label: 'Akhir Masa Pajak', date: true },
]

const statusOptions = [
  { kdststagih: '00', label: 'Dibuat' },
  { kdststagih: '01', label: 'Diterima' },
  { kdststagih: '02', label: 'Dijual' },
  { kdststagih: '03', label: 'Hilang' },
  { kdststagih: '04', label: 'Rusak' },
  { kdststagih: '05', label: 'Gagal' },
  { kdststagih: '06', label: 'Hapus' },
]

type Filters = {
  dataSurat: boolean
  status: string
  searchKey: string
  searchValue: string
  page: number
  limit: number
}

type TableItem = SuratTagihanEligibleTaxpayerDTO | SuratTagihanListItemDTO

const formatDate = (value?: string | null) => {
  if (!value) return '-'
  const parts = value.slice(0, 10).split('-')
  return parts.length === 3 ? parts.reverse().join('-') : value
}

export const TransaksiSuratTagihanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const location = useLocation()
  const [filters, setFilters] = useState<Filters>({
    dataSurat: false,
    status: '',
    searchKey: 'objekbadanno',
    searchValue: '',
    page: 1,
    limit: 5,
    ...location.state?.suratTagihanFilters,
  })
  const [items, setItems] = useState<TableItem[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const selectedField = searchFields.find((field) => field.key === filters.searchKey)!

  const updateFilters = (changes: Partial<Filters>) => {
    setIsLoading(true)
    setLoadError(null)
    setItems([])
    setTotal(0)
    setFilters((previous) => ({ ...previous, page: 1, ...changes }))
  }

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      const params: SuratTagihanListParams = { page: filters.page, limit: filters.limit }
      if (filters.dataSurat && filters.status) params.status = filters.status
      const value = filters.searchValue.trim()
      if (value) {
        params.search_key = filters.searchKey
        if (filters.dataSurat && selectedField.date) {
          // The list endpoint accepts date ranges instead of search_value for dates.
          params.start_date = value
          params.end_date = value
        } else {
          params.search_value = value
        }
      }

      try {
        const response = filters.dataSurat
          ? await suratTagihanApi.list(params, { signal: controller.signal })
          : await suratTagihanApi.eligibleTaxpayers(params, { signal: controller.signal })
        if (controller.signal.aborted) return
        const lastPage = Math.max(1, Math.ceil(response.data.total / filters.limit))
        if (filters.page > lastPage) {
          setFilters((previous) => ({ ...previous, page: lastPage }))
          return
        }
        setItems(response.data.items)
        setTotal(response.data.total)
        setIsLoading(false)
      } catch (error) {
        if (controller.signal.aborted) return
        setLoadError(error instanceof Error ? error.message : 'Gagal memuat data surat tagihan.')
        setIsLoading(false)
      }
    }, 300)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [filters, selectedField.date, reload])

  const totalPages = Math.max(1, Math.ceil(total / filters.limit))
  const firstIndex = (filters.page - 1) * filters.limit
  const firstVisiblePage = Math.max(1, Math.min(filters.page - 1, totalPages - 2))
  const visiblePages = Array.from(
    { length: Math.min(3, totalPages) },
    (_, index) => firstVisiblePage + index,
  )
  const inputClass = `border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-700'
  }`
  const pageButtonClass = `px-3 py-1 text-xs font-bold rounded border disabled:opacity-50 ${
    isDarkMode ? 'border-slate-600 text-gray-300' : 'border-gray-300 text-gray-600'
  }`
  const cellClass = `px-6 py-2.5 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`
  const columnCount = filters.dataSurat ? 9 : 8

  return (
    <div className="-mb-6 -mt-3 flex min-h-0 flex-col gap-2">
      <div className={`shrink-0 rounded-lg border p-2 flex flex-col sm:flex-row items-center gap-2 ${
        isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
      }`}>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 w-full">
          <select
            aria-label="Cari berdasarkan"
            value={filters.searchKey}
            onChange={(event) => updateFilters({ searchKey: event.target.value, searchValue: '' })}
            className={`search-param-select px-3 py-2 w-full sm:w-48 font-semibold ${inputClass}`}
          >
            {searchFields.filter((field) => filters.dataSurat || !field.suratOnly).map((field) => (
              <option key={field.key} value={field.key}>{field.label}</option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            {selectedField.date ? (
              <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            ) : (
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            )}
            <input
              type={selectedField.date ? 'date' : 'text'}
              aria-label={`Cari berdasarkan ${selectedField.label}`}
              placeholder={`Cari ${selectedField.label.toLowerCase()}...`}
              value={filters.searchValue}
              onChange={(event) => updateFilters({ searchValue: event.target.value })}
              style={selectedField.date ? { colorScheme: isDarkMode ? 'dark' : 'light' } : undefined}
              className={`pl-10 pr-4 py-2 w-full ${inputClass}`}
            />
          </div>
          {filters.dataSurat && (
            <select
              aria-label="Filter status surat"
              value={filters.status}
              onChange={(event) => updateFilters({ status: event.target.value })}
              className={`px-3 py-2 w-full sm:w-40 ${inputClass}`}
            >
              <option value="">Semua Status</option>
              {statusOptions.map(({ kdststagih, label }) => (
                <option key={kdststagih} value={kdststagih}>{label}</option>
              ))}
            </select>
          )}
        </div>
        <Link
          to="cetak-laporan"
          state={{ suratTagihanFilters: filters }}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:w-auto"
        >
          <Printer size={16} aria-hidden="true" />
          Cetak Data
        </Link>
      </div>

      <SectionCard
        title="Daftar Surat Tagihan"
        subtitle={
          <div className="flex flex-wrap items-center gap-3">
            <span>{filters.dataSurat ? 'Data surat tagihan' : 'Data wajib pajak yang dapat ditagih'}</span>
            <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
              <input
                type="checkbox"
                checked={filters.dataSurat}
                onChange={(event) => {
                  const dataSurat = event.target.checked
                  updateFilters({
                    dataSurat,
                    status: '',
                    ...(!dataSurat && selectedField.suratOnly
                      ? { searchKey: 'objekbadanno', searchValue: '' }
                      : {}),
                  })
                }}
                className="w-4 h-4 accent-blue-600"
              />
              Data Surat
            </label>
          </div>
        }
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <label htmlFor="surat-tagihan-limit">Tampilkan</label>
            <select
              id="surat-tagihan-limit"
              value={filters.limit}
              onChange={(event) => updateFilters({ limit: Number(event.target.value) })}
              className={`border rounded p-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 ${
                isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-700'
              }`}
            >
              {[5, 10, 20].map((limit) => <option key={limit} value={limit}>{limit}</option>)}
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="max-h-[calc(100vh-22rem)] min-h-[10rem] overflow-auto" aria-busy={isLoading}>
          <table className="w-full text-left">
            <thead className={`text-xs uppercase font-bold border-b ${
              isDarkMode ? 'bg-slate-700 text-gray-300 border-slate-600' : 'bg-gray-50 text-gray-500 border-gray-200'
            }`}>
              <tr>
                {['No.', 'Nopol', 'Pemilik', 'Jenis', 'Wilayah', 'Akhir Masa Pajak', 'Jumlah Surat',
                  ...(filters.dataSurat ? ['Status'] : [])].map((label) => (
                  <th key={label} scope="col" className="px-6 py-3 whitespace-nowrap">{label}</th>
                ))}
                <th scope="col" className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {isLoading ? (
                <tr><td colSpan={columnCount} className={`${cellClass} py-8 text-center`} role="status">Memuat data...</td></tr>
              ) : loadError ? (
                <tr><td colSpan={columnCount} className="px-6 py-8 text-center text-sm text-red-500">
                  <div role="alert">{loadError}</div>
                  <button className="mt-2 text-blue-600 underline" onClick={() => {
                    setIsLoading(true)
                    setLoadError(null)
                    setReload((previous) => previous + 1)
                  }}>Coba lagi</button>
                </td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={columnCount} className={`${cellClass} py-8 text-center`}>Tidak ada data yang ditemukan.</td></tr>
              ) : items.map((item, index) => (
                <tr
                  key={'idwp' in item ? `wp-${item.idwp}` : `surat-${item.idpenagihan}`}
                  className={`transition-colors ${isDarkMode ? 'hover:bg-slate-700' : 'hover:bg-gray-50'}`}
                >
                  <td className={cellClass}>{firstIndex + index + 1}</td>
                  <td className={`${cellClass} whitespace-nowrap`}>{item.nopol}</td>
                  <td className={cellClass}>{item.pemilik}</td>
                  <td className={cellClass}>{item.jenis}</td>
                  <td className={cellClass}>{item.wilayah}</td>
                  <td className={`${cellClass} whitespace-nowrap`}>{formatDate('masaakhir' in item ? item.masaakhir : item.akhirskp)}</td>
                  <td className={cellClass}>{item.count}</td>
                  {filters.dataSurat && <td className={cellClass}>{'status' in item ? item.status : '-'}</td>}
                  <td className={`${cellClass} text-right`}>
                    <Link
                      to={filters.dataSurat && 'idpenagihan' in item
                        ? `${location.pathname}/detail/${item.idpenagihan}`
                        : `${location.pathname}/detail-baru/${'idwp' in item ? item.idwp : ''}`}
                      state={{ suratTagihanFilters: filters }}
                      aria-label={`Lihat detail surat tagihan ${item.nopol}`}
                      title="Lihat detail"
                      className={`inline-flex p-2 rounded-lg transition-all duration-200 group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                        isDarkMode ? 'text-blue-300 hover:bg-blue-400/10' : 'text-blue-600 hover:bg-blue-50'
                      }`}
                    >
                      <Eye size={18} className="group-hover:scale-110 transition-transform" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={`px-4 py-3 border-t flex flex-wrap justify-between items-center gap-2 ${
          isDarkMode ? 'border-slate-700' : 'border-gray-100'
        }`}>
          <span className="text-xs text-gray-500 font-medium" aria-live="polite">
            Menampilkan {items.length ? firstIndex + 1 : 0} - {items.length ? firstIndex + items.length : 0} dari {total} data
          </span>
          <nav aria-label="Pagination surat tagihan" className="flex gap-1 items-center">
            <button className={pageButtonClass} disabled={isLoading || filters.page <= 1}
              onClick={() => updateFilters({ page: filters.page - 1 })}>Sebelumnya</button>
            {visiblePages.map((page) => (
              <button key={page} disabled={isLoading} aria-current={page === filters.page ? 'page' : undefined}
                onClick={() => updateFilters({ page })}
                className={page === filters.page
                  ? 'px-3 py-1 text-xs font-bold rounded border bg-blue-600 text-white border-blue-600 disabled:opacity-50'
                  : pageButtonClass}>{page}</button>
            ))}
            <button className={pageButtonClass} disabled={isLoading || filters.page >= totalPages}
              onClick={() => updateFilters({ page: filters.page + 1 })}>Berikutnya</button>
          </nav>
        </div>
      </SectionCard>
    </div>
  )
}
