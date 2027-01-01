import { Calendar, Eye, Search } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { penagihan, type Detail, type Skp } from '../../../Api/penagihan'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { FormDetailPenagihan } from '../form/form-penagihan/FormDetailPenagihan'
import { tanggal } from './penagihanPdf'

const fields = {
  nopol: 'Nomor Polisi',
  lama: 'Nomor Lama',
  pemilik: 'Nama Pemilik',
  alamat: 'Alamat Pemilik',
  skp: 'Nomor SKP',
  penetapan: 'Tanggal SKP',
  tempo: 'Jatuh Tempo',
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Permintaan gagal.')
const primary =
  'rounded-md bg-blue-600 px-4 py-2 font-bold transition-colors text-white hover:bg-blue-700 disabled:opacity-50'
const link = 'font-semibold text-blue-500 hover:underline disabled:opacity-50'

export const TransaksiPenagihanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const filters = useLocation().state?.penagihan as
    | { field: string; value: string; exact: boolean; page: number; pageSize?: number }
    | undefined
  const [field, setField] = useState(filters?.field ?? 'nopol')
  const [value, setValue] = useState(filters?.value ?? '')
  const [exact, setExact] = useState(filters?.exact ?? false)
  const [retry, setRetry] = useState(0)
  const [pageSize, setPageSize] = useState(filters?.pageSize ?? 20)
  const [page, setPage] = useState(filters?.page ?? 1)
  const [list, setList] = useState<{ items: Skp[]; total: number; canPrint: boolean }>()
  const [data, setData] = useState<Detail>()
  const [signerId, setSignerId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dateField = field === 'penetapan' || field === 'tempo'
  const SearchIcon = dateField ? Calendar : Search
  const input = `min-w-0 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode ? 'border-slate-600 bg-slate-900 text-white [color-scheme:dark]' : 'border-gray-300 bg-gray-50 text-gray-700'
  }`
  const totalPages = Math.max(1, Math.ceil((list?.total ?? 0) / pageSize))
  const firstPage = Math.max(1, Math.min(page - 1, totalPages - 2))
  const visiblePages = Array.from({ length: Math.min(3, totalPages) }, (_, i) => firstPage + i)
  const offset = (page - 1) * pageSize
  const pageButton = `rounded border px-2 py-1 text-xs font-bold sm:px-3 disabled:opacity-50 ${
    isDarkMode
      ? 'border-slate-600 text-gray-300 enabled:hover:bg-slate-700'
      : 'border-gray-300 text-gray-600 enabled:hover:bg-gray-50'
  }`

  useEffect(() => {
    if (data) return
    const controller = new AbortController()
    const id = setTimeout(async () => {
      try {
        const result = await penagihan.list(
          new URLSearchParams({ field, value, exact: String(exact), page: String(page), limit: String(pageSize) }),
          controller.signal,
        )
        if (controller.signal.aborted) return
        if (!result.items.length && page > 1) setPage(Math.max(1, Math.ceil(result.total / pageSize)))
        else setList(result)
      } catch (e) {
        if (!controller.signal.aborted) setError(message(e))
      }
    }, 250)
    return () => {
      clearTimeout(id)
      controller.abort()
    }
  }, [data, field, value, exact, page, pageSize, retry])

  function reset(next = 1) {
    setPage(next)
    setList(undefined)
    setError('')
  }

  async function open(key: number) {
    setBusy(true)
    setError('')
    try {
      setData(await penagihan.detail(key))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  if (data) {
    return (
      <FormDetailPenagihan
        initialData={data}
        signerId={signerId}
        onSignerChange={setSignerId}
        onBack={() => {
          setData(undefined)
          reset(page)
        }}
      />
    )
  }

  return (
    <fieldset disabled={busy} className="w-full min-w-0 text-sm">
      {error && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      <div className="-mb-6 -mt-3 grid min-h-0 grid-cols-1 gap-2">
        <div className={`flex flex-wrap items-center gap-2 rounded-2xl border p-2 ${
          isDarkMode ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'
        }`}>
          <select
            aria-label="Kriteria pencarian"
            className={input + ' search-param-select w-full font-semibold sm:w-48'}
            value={field}
            onChange={(e) => {
              setField(e.target.value)
              setValue('')
              reset()
            }}
          >
            {Object.entries(fields).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            <SearchIcon size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className={input + ' w-full pl-10'}
              aria-label="Cari"
              placeholder="Cari data…"
              type={dateField ? 'date' : 'search'}
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                reset()
              }}
            />
          </div>
          {!dateField && (
            <label className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
              <input
                className="h-4 w-4 accent-blue-600"
                type="checkbox"
                checked={exact}
                onChange={(e) => {
                  setExact(e.target.checked)
                  reset()
                }}
              />{' '}
              Match
            </label>
          )}
          {list?.canPrint && (
            <button
              className={primary + ' ml-auto'}
              onClick={() => navigate('laporan-bulanan', {
                state: { penagihan: { field, value, exact, page, pageSize } },
              })}
            >
              Laporan Bulanan
            </button>
          )}
        </div>
        <SectionCard
          isDarkMode={isDarkMode}
          title="Penagihan PKB"
          subtitle="Daftar SKP dengan peringatan atau riwayat surat"
          action={
            <label className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Tampilkan
              <select
                aria-label="Jumlah baris per halaman"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value))
                  reset()
                }}
                className={`cursor-pointer rounded border p-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 ${
                  isDarkMode ? 'border-slate-600 bg-slate-700 text-white' : 'border-gray-300 bg-white text-gray-700'
                }`}
              >
                {[10, 20, 50, 100, 200].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
              entri
            </label>
          }
          noPadding
        >
          <div className="max-h-[calc(100vh-22rem)] min-h-[10rem] overflow-auto">
            <table className="w-full text-left">
              <thead className={`sticky top-0 z-10 border-b text-xs font-bold ${
                isDarkMode ? 'border-slate-600 bg-slate-700 text-gray-300' : 'border-gray-200 bg-gray-50 text-gray-500'
              }`}>
                <tr>
                  {[
                    'Nomor polisi',
                    'Pemilik',
                    'Nomor SKP',
                    'Penetapan',
                    'Jatuh tempo',
                    'Status',
                    'Surat',
                    'Aksi',
                  ].map((h) => (
                    <th key={h} className="h-12 whitespace-nowrap px-6 last:text-right">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
                {list?.items.map((item) => (
                  <tr key={item.idkohir} className={`transition-colors ${isDarkMode ? 'hover:bg-slate-700' : 'hover:bg-gray-50'}`}>
                    {[
                      item.nopol,
                      item.pemilik,
                      item.nokohir,
                      tanggal(item.penetapan),
                      tanggal(item.tempo),
                      item.nonaktif ? 'Nonaktif' : item.status || '—',
                      item.jumlah,
                    ].map((v, i) => (
                      <td
                        key={i}
                        className={`px-6 py-2.5 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                      >
                        {v}
                      </td>
                    ))}
                    <td className="px-6 py-2.5 text-right">
                      <button
                        type="button"
                        title="Detail"
                        aria-label={`Detail ${item.nopol}`}
                        className={`group rounded-lg p-1.5 transition-colors ${
                          isDarkMode ? 'text-blue-400 hover:bg-blue-400/10' : 'text-blue-600 hover:bg-blue-50'
                        }`}
                        onClick={() => void open(item.idkohir)}
                      >
                        <Eye size={18} aria-hidden="true" className="transition-transform group-hover:scale-110" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!list?.items.length && (
            <div className="py-8 text-center">
              {list ? (
                'Data tidak ditemukan.'
              ) : error ? (
                <button
                  className={link}
                  onClick={() => {
                    reset(page)
                    setRetry(retry + 1)
                  }}
                >
                  Coba lagi
                </button>
              ) : (
                'Memuat…'
              )}
            </div>
          )}
          {list && (
            <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 ${
              isDarkMode ? 'border-slate-700' : 'border-gray-100'
            }`}>
              <span className={`text-xs font-medium ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                Menampilkan {list.items.length ? offset + 1 : 0} - {offset + list.items.length} dari {list.total} data
              </span>
              <nav aria-label="Halaman penagihan" className="flex flex-wrap items-center gap-1">
                <button className={pageButton} disabled={page === 1} onClick={() => reset(page - 1)}>
                  Sebelumnya
                </button>
                {visiblePages.map((number) => (
                  <button
                    key={number}
                    aria-current={number === page ? 'page' : undefined}
                    className={number === page
                      ? 'rounded border border-blue-600 bg-blue-600 px-2 py-1 text-xs font-bold text-white sm:px-3'
                      : pageButton}
                    onClick={() => number !== page && reset(number)}
                  >
                    {number}
                  </button>
                ))}
                <button className={pageButton} disabled={page >= totalPages} onClick={() => reset(page + 1)}>
                  Berikutnya
                </button>
              </nav>
            </div>
          )}
        </SectionCard>
      </div>
    </fieldset>
  )
}
